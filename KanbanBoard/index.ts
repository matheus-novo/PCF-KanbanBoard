import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { KanbanView, IKanbanViewProps, IKanbanCard } from "./KanbanView";
import * as React from "react";

export class KanbanBoard implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private notifyOutputChanged: () => void;
    
    // Variáveis locais para guardar o resultado do arrasto temporariamente
    private idArrastado = "";
    private statusDestino = 0;
    private ultimoEvento = "";
    private ultimoEstadoRecarga = false;

    constructor() {
        //void
    }

    public init(context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void): void {
        this.notifyOutputChanged = notifyOutputChanged;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
        const dataset = context.parameters.tabelaCardsKanban;
        const listaCards: IKanbanCard[] = [];
        const colunasDinamicas = context.parameters.nomesDasColunas.raw?.split(",") ?? ["Novo", "Em Andamento", "Concluído"];

        if (!dataset.loading) {
            dataset.sortedRecordIds.forEach((recordId) => {
                const linha = dataset.records[recordId];
                listaCards.push({
                    recordId: recordId,
                    id: linha.getFormattedValue("cardId") ?? recordId,
                    titulo: linha.getFormattedValue("cardTitulo") ?? "Sem Título",
                    descricao: linha.getFormattedValue("cardDescricao") ?? "Sem Descrição",
                    statusName: linha.getFormattedValue("cardStatusName") ?? "Sem Status",
                    statusId: linha.getValue("cardStatusId") as number ?? 0
                });
            });
        }

        const gatilhoRecarga = context.parameters.recarregarDados.raw ?? false;
        if (gatilhoRecarga !== this.ultimoEstadoRecarga) {
            this.ultimoEstadoRecarga = gatilhoRecarga;
            context.parameters.tabelaCardsKanban.refresh();
        }

        const props: IKanbanViewProps  = {
            itens: listaCards,
            nomesColunas: colunasDinamicas,
            
            // Quando o React avisar que o card caiu na nova coluna...
            onCardDropped: (idDoCard: string, idNovoStatus: number) => {
                // 1. Nós salvamos os valores nas variáveis globais da classe
                this.idArrastado = idDoCard;
                this.statusDestino = idNovoStatus;
                this.ultimoEvento = "DROP";
                // 2. Avisamos o Power Apps: "Opa, uma saída de dados mudou, leia o getOutputs e rode o OnChange!"
                this.notifyOutputChanged();
            },

            onCardClick:(idInterno: string) => {
                context.parameters.tabelaCardsKanban.setSelectedRecordIds([idInterno]);
                this.ultimoEvento = "CLIQUE";
                this.notifyOutputChanged();
            }
        };

        return React.createElement(KanbanView, props);
    }

    public getOutputs(): IOutputs {
        // 3. O Power Apps bate aqui e puxa os valores para as propriedades Bounds
        return {
            itemArrastadoId: this.idArrastado,
            novoStatus: this.statusDestino,
            ultimoEvento: this.ultimoEvento
        };
    }

    public destroy(): void {
        //void
    }
}