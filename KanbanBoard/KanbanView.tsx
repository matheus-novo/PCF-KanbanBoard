import * as React from 'react';
import { Stack, Text, DocumentCard } from '@fluentui/react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

export interface IKanbanCard {
    id: string;
    titulo: string;
    status: string;
}

export interface IKanbanViewProps {
    itens: IKanbanCard[];
    onCardDropped: (idDoCard: string, nomeDoNovoStatus: string) => void;
}

export const KanbanView: React.FC<IKanbanViewProps> = ({ itens, onCardDropped }) => {
    
    // 1. Memória Local (Optimistic UI)
    // O React copia os dados do Power Apps e passa a gerenciar a movimentação localmente
    const [cardsLocais, setCardsLocais] = React.useState<IKanbanCard[]>([]);

    React.useEffect(() => {
        setCardsLocais(itens);
    }, [itens]);

    // As colunas fixas do nosso Kanban (Obrigatório que os dados do banco tenham esses mesmos nomes)
    const colunas = ["Novo", "Em Andamento", "Concluído"];

    // 2. A Função Mágica que roda quando o usuário solta o card
    const onDragEnd = (result: DropResult) => {
        const { destination, source, draggableId } = result;

        // Se soltou o card fora do quadro ou em lugar inválido, não faz nada
        if (!destination) return;

        // Se soltou exatamente no mesmo lugar onde pegou, não faz nada
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        const novoStatus = destination.droppableId;

        // 3. Atualizamos a tela do React na MESMA HORA (Sem piscar)
        const cardsAtualizados = cardsLocais.map(card => {
            if (card.id === draggableId) {
                return { ...card, status: novoStatus };
            }
            return card;
        });
        
        setCardsLocais(cardsAtualizados);

        // 4. Gritamos para o index.ts: "O card trocou de coluna! Avise o Power Apps!"
        onCardDropped(draggableId, novoStatus);
    };

    return (
        // Contexto global que escuta o arrasto
        <DragDropContext onDragEnd={onDragEnd}>
            <Stack horizontal tokens={{ childrenGap: 20 }} style={{ padding: 20, minHeight: '80vh' }}>
                
                {/* Loop para desenhar cada Coluna */}
                {colunas.map((nomeColuna) => {
                    // Filtramos apenas os cards que pertencem a esta coluna
                    const cardsDaColuna = cardsLocais.filter(c => c.status === nomeColuna);

                    return (
                        <Stack key={nomeColuna} style={{ width: 320, backgroundColor: '#f3f2f1', borderRadius: 8, padding: 15 }}>
                            
                            <Text variant="xLarge" style={{ fontWeight: '600', marginBottom: 15 }}>{nomeColuna}</Text>
                            
                            {/* Área onde podemos soltar os itens */}
                            <Droppable droppableId={nomeColuna}>
                                {(provided) => (
                                    <div 
                                        ref={provided.innerRef} 
                                        {...provided.droppableProps}
                                        style={{ minHeight: 400 }} // Garante que a coluna tenha altura mesmo vazia
                                    >
                                        
                                        {/* Loop para desenhar os Cards dentro da Coluna */}
                                        {cardsDaColuna.map((card, index) => (
                                            <Draggable key={card.id} draggableId={card.id} index={index}>
                                                {(provided) => (
                                                    <div
                                                        ref={provided.innerRef}
                                                        {...provided.draggableProps}
                                                        {...provided.dragHandleProps} // Onde o usuário "pega" o card
                                                        style={{
                                                            marginBottom: 12,
                                                            ...provided.draggableProps.style
                                                        }}
                                                    >
                                                        {/* O visual do nosso Card */}
                                                        <DocumentCard style={{ padding: 16, cursor: 'grab', borderLeft: '4px solid #0078d4' }}>
                                                            <Text variant="mediumPlus">{card.titulo}</Text>
                                                            <Text variant="small" style={{ color: '#605e5c', display: 'block', marginTop: 8 }}>
                                                                ID: {card.id.substring(0, 8)}...
                                                            </Text>
                                                        </DocumentCard>
                                                    </div>
                                                )}
                                            </Draggable>
                                        ))}
                                        
                                        {/* Espaço reservado para a animação do card caindo */}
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