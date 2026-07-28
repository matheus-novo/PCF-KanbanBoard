import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { KanbanView, IKanbanViewProps, IKanbanCard } from "./KanbanView";
import * as React from "react";

export class KanbanBoard implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private notifyOutputChanged: () => void;
    
    // Variáveis locais para guardar o resultado do arrasto temporariamente
    private idArrastado = "";
    private statusDestino = "";

    constructor() {
        //void
    }

    public init(context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void): void {
        this.notifyOutputChanged = notifyOutputChanged;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
        const dataset = context.parameters.tabelaKanban;
        const listaCards: IKanbanCard[] = [];

        if (!dataset.loading) {
            dataset.sortedRecordIds.forEach((recordId) => {
                const linha = dataset.records[recordId];
                listaCards.push({
                    id: linha.getFormattedValue("colunaId") ?? recordId,
                    titulo: linha.getFormattedValue("colunaTitulo") ?? "Sem Título",
                    status: linha.getFormattedValue("colunaStatus") ?? "Sem Status"
                });
            });
        }

        const props: IKanbanViewProps  = {
            itens: listaCards,
            
            // Quando o React avisar que o card caiu na nova coluna...
            onCardDropped: (idDoCard: string, nomeDoNovoStatus: string) => {
                // 1. Nós salvamos os valores nas variáveis globais da classe
                this.idArrastado = idDoCard;
                this.statusDestino = nomeDoNovoStatus;
                
                // 2. Avisamos o Power Apps: "Opa, uma saída de dados mudou, leia o getOutputs e rode o OnChange!"
                this.notifyOutputChanged();
            }
        };

        return React.createElement(KanbanView, props);
    }

    public getOutputs(): IOutputs {
        // 3. O Power Apps bate aqui e puxa os valores para as propriedades Bounds
        return {
            itemArrastadoId: this.idArrastado,
            novoStatus: this.statusDestino
        };
    }

    public destroy(): void {
        //void
    }
}