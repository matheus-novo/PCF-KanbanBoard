import * as React from 'react';
import { Stack, Text, DocumentCard } from '@fluentui/react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

export interface IKanbanCard {
    recordId: string;
    id: string;
    titulo: string;
    descricao: string;
    statusName: string;
    statusId: number;
    ordem: number;
    color: string;
}

export interface IKanbanViewProps {
    itens: IKanbanCard[];
    nomesColunas: string[];
    onCardDropped: (idDoCard: string, idNovoStatus: number, novoStatusName: string, novaOrdem: number) => void;
    onCardClick: (idDoCard: string) => void;
}

// Espaçamento usado para calcular a nova "ordem" de um card sem precisar renumerar
// os outros cards da coluna. Ver observações no final sobre seed/rebalanceamento.
const GAP_ORDEM = 1000;

// Tempo máximo que uma alteração otimista fica "protegida" contra ser sobrescrita
// pelos dados vindos do Power Apps. Depois disso, se o Patch não confirmou, assumimos
// que algo deu errado e voltamos a confiar 100% no servidor (evita ficar preso).
const TIMEOUT_PENDENCIA_MS = 8000;

interface IPendencia {
    recordId: string;
    statusId: number;
    statusName: string;
    ordem: number;
    timestamp: number;
}

function calcularNovaOrdem(cardsOrdenadosPorOrdem: IKanbanCard[], indiceDestino: number): number {
    if (cardsOrdenadosPorOrdem.length === 0) {
        return GAP_ORDEM;
    }
    if (indiceDestino <= 0) {
        return cardsOrdenadosPorOrdem[0].ordem - GAP_ORDEM;
    }
    if (indiceDestino >= cardsOrdenadosPorOrdem.length) {
        return cardsOrdenadosPorOrdem[cardsOrdenadosPorOrdem.length - 1].ordem + GAP_ORDEM;
    }

    const anterior = cardsOrdenadosPorOrdem[indiceDestino - 1].ordem;
    const seguinte = cardsOrdenadosPorOrdem[indiceDestino].ordem;
    const meio = Math.floor((anterior + seguinte) / 2);

    // Se não sobra espaço entre os vizinhos (ex: ordem 5 e 6), não há número inteiro
    // no meio. Cai para "seguinte" — funciona, mas é sinal de que essa coluna já
    // esgotou o espaçamento e merece uma renumeração (ver observações).
    return meio > anterior ? meio : seguinte;
}

export const KanbanView: React.FC<IKanbanViewProps> = ({ itens, nomesColunas, onCardDropped, onCardClick }) => {

    const [cardsLocais, setCardsLocais] = React.useState<IKanbanCard[]>([]);
    const pendenteRef = React.useRef<IPendencia | null>(null);

    React.useEffect(() => {
        setCardsLocais(atual => {
            const pendente = pendenteRef.current;

            if (pendente) {
                const expirou = Date.now() - pendente.timestamp > TIMEOUT_PENDENCIA_MS;
                const cardNoBanco = itens.find(i => i.recordId === pendente.recordId);
                const confirmado = !!cardNoBanco
                    && cardNoBanco.statusId === pendente.statusId
                    && cardNoBanco.ordem === pendente.ordem;

                if (confirmado || expirou) {
                    // O banco já reflete a mudança (ou desistimos de esperar): os
                    // dados novos passam a ser a verdade, sem qualquer patch local.
                    pendenteRef.current = null;
                    return itens;
                }

                // Ainda não confirmado: aplicamos os dados novos em todos os cards,
                // MENOS no que está pendente — nele mantemos o valor otimista, senão
                // ele "pisca" de volta para a posição antiga por causa de um
                // updateView que chegou antes do Patch terminar.
                return itens.map(item =>
                    item.recordId === pendente.recordId
                        ? { ...item, statusId: pendente.statusId, statusName: pendente.statusName, ordem: pendente.ordem }
                        : item
                );
            }

            // Sem pendência: só substitui o estado se algo realmente mudou.
            // Evita re-render/flash a cada updateView que não trouxe mudança real.
            const mudou = itens.length !== atual.length || itens.some(item => {
                const local = atual.find(c => c.recordId === item.recordId);
                return !local
                    || local.statusId !== item.statusId
                    || local.ordem !== item.ordem
                    || local.titulo !== item.titulo
                    || local.descricao !== item.descricao
                    || local.statusName !== item.statusName;
            });

            return mudou ? itens : atual;
        });
    }, [itens]);

    const onDragEnd = (result: DropResult) => {
        const { destination, source, draggableId } = result;

        if (!destination) return;
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        // droppableId agora é o ÍNDICE da coluna (string), não mais o nome exibido.
        // Isso elimina a dependência de indexOf() por nome, que quebrava com nomes
        // duplicados, espaços extras ("Feito " vs "Feito") ou acentuação diferente.
        const novoStatus = parseInt(destination.droppableId, 10);
        const nomeColunaDestino = nomesColunas[novoStatus];

        // draggableId agora é o recordId (chave garantida única pelo próprio dataset
        // do PCF), em vez do "cardId" formatado, que depende do maker manter único.
        const cardArrastado = cardsLocais.find(c => c.recordId === draggableId);
        if (!cardArrastado) return;

        const outrosCards = cardsLocais.filter(c => c.recordId !== draggableId);

        // Importante: ordenar por "ordem" ANTES de calcular vizinhos. cardsLocais não
        // é mantido ordenado — só é ordenado na hora de renderizar. Sem isso, o índice
        // visual (destination.index) não bate com a posição real do array, e a nova
        // ordem calculada fica errada (essa era uma causa direta do bug de ordenação).
        const cardsDaColunaDestino = outrosCards
            .filter(c => c.statusId === novoStatus)
            .sort((a, b) => a.ordem - b.ordem);

        const cardsDeOutrasColunas = outrosCards.filter(c => c.statusId !== novoStatus);

        const novaOrdem = calcularNovaOrdem(cardsDaColunaDestino, destination.index);

        const cardAtualizado: IKanbanCard = {
            ...cardArrastado,
            statusId: novoStatus,
            statusName: nomeColunaDestino,
            ordem: novaOrdem
        };

        cardsDaColunaDestino.splice(destination.index, 0, cardAtualizado);
        setCardsLocais([...cardsDeOutrasColunas, ...cardsDaColunaDestino]);

        pendenteRef.current = {
            recordId: cardArrastado.recordId,
            statusId: novoStatus,
            statusName: nomeColunaDestino,
            ordem: novaOrdem,
            timestamp: Date.now()
        };

        // O output para o Power Apps continua usando o "id" de negócio (cardId), que
        // é o campo que o maker configurou para localizar o registro no Patch/LookUp.
        onCardDropped(cardArrastado.id, novoStatus, nomeColunaDestino, novaOrdem);
    };

    return (
        <DragDropContext onDragEnd={onDragEnd}>
            <Stack horizontal tokens={{ childrenGap: 20 }} style={{ padding: 20, minHeight: '80vh', display: 'flex', justifyContent: 'center', width: '100%' }}>

                {nomesColunas.map((nomeColuna, index) => {
                    const cardsDaColuna = cardsLocais.filter(c => c.statusId === index).sort((a, b) => a.ordem - b.ordem);

                    return (
                        <Stack key={`${index}-${nomeColuna}`} style={{ width: 320, backgroundColor: '#f3f2f1', borderRadius: 8, padding: 15 }}>

                            <Text variant="xLarge" style={{ fontWeight: '600', marginBottom: 15, textAlign: 'center', display: 'block' }}>{nomeColuna}</Text>

                            <Droppable droppableId={String(index)}>
                                {(provided) => (
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        style={{ minHeight: 400 }}
                                    >

                                        {cardsDaColuna.map((card, idx) => (
                                            <Draggable key={card.recordId} draggableId={card.recordId} index={idx}>
                                                {(provided) => (
                                                    <div
                                                        ref={provided.innerRef}
                                                        {...provided.draggableProps}
                                                        {...provided.dragHandleProps}
                                                        style={{
                                                            marginBottom: 12,
                                                            ...provided.draggableProps.style
                                                        }}
                                                    >
                                                        <DocumentCard
                                                            style={{ padding: 16, cursor: 'grab', borderLeft: `4px solid ${card.color}`, margin: 0 }}
                                                            onClick={() => onCardClick(card.recordId)}
                                                        >
                                                            <Text variant="mediumPlus">{card.titulo}</Text>
                                                            <Text variant="small" style={{ color: '#605e5c', display: 'block', marginTop: 8 }}>
                                                                {card.descricao.substring(0, 50)}...
                                                            </Text>
                                                        </DocumentCard>
                                                    </div>
                                                )}
                                            </Draggable>
                                        ))}

                                        {provided.placeholder}
                                    </div>
                                )}
                            </Droppable>

                        </Stack>
                    );
                })}

            </Stack>
        </DragDropContext>
    );
};