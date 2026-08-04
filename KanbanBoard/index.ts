import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { KanbanView, IKanbanViewProps, IKanbanCard } from "./KanbanView";
import * as React from "react";

const COLUNAS_PADRAO = ["Novo", "Em Andamento", "Concluído"];

export class KanbanBoard implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private notifyOutputChanged: () => void;

    // Variáveis locais para guardar o resultado do arrasto temporariamente
    private idArrastado = "";
    private statusDestino = 0;
    private ultimoEvento = "";
    private ultimoEstadoRecarga = false;
    private novaOrdem = 0;
    private novoStatusName = "";

    // Cache do último dataset já carregado. Enquanto dataset.loading === true (ex:
    // durante um refresh()), reaproveitamos essa lista em vez de mandar um array
    // vazio pro KanbanView — sem isso, o board "piscava" para vazio a cada reload.
    private ultimaListaCards: IKanbanCard[] = [];

    // Cache das colunas já tratadas (trim + filtro), para não reprocessar a string
    // a cada updateView.
    private colunasRawCache: string | null = null;
    private colunasCache: string[] = COLUNAS_PADRAO;

    constructor() {
        //void
    }

    public init(context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void): void {
        this.notifyOutputChanged = notifyOutputChanged;
    }

    private obterColunas(raw: string | null | undefined): string[] {
        if (raw === this.colunasRawCache) {
            return this.colunasCache;
        }

        this.colunasRawCache = raw ?? "";
        const partes = (raw ?? "")
            .split(",")
            .map(nome => nome.trim())
            .filter(nome => nome.length > 0);

        // Guarda-chuva para nomesDasColunas vazio/inválido: sem isso, split(",") de
        // "" retornava [""] — uma coluna "fantasma" sem nome.
        this.colunasCache = partes.length > 0 ? partes : COLUNAS_PADRAO;
        return this.colunasCache;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
        const dataset = context.parameters.tabelaCardsKanban;
        const colunasDinamicas = this.obterColunas(context.parameters.nomesDasColunas.raw);

        if (!dataset.loading) {
            const novaLista: IKanbanCard[] = [];
            dataset.sortedRecordIds.forEach((recordId) => {
                const linha = dataset.records[recordId];
                novaLista.push({
                    recordId: recordId,
                    id: linha.getFormattedValue("cardId") ?? recordId,
                    titulo: linha.getFormattedValue("cardTitulo") ?? "Sem Título",
                    descricao: linha.getFormattedValue("cardDescricao") ?? "Sem Descrição",
                    statusName: linha.getFormattedValue("cardStatusName") ?? colunasDinamicas[0],
                    statusId: (linha.getValue("cardStatusId") as number) ?? 0,
                    ordem: (linha.getValue("cardOrdem") as number) ?? 0,
                    color: linha.getFormattedValue("cardColor") ?? "#0078D4"
                });
            });
            this.ultimaListaCards = novaLista;
        }

        const gatilhoRecarga = context.parameters.recarregarDados.raw ?? false;
        if (gatilhoRecarga !== this.ultimoEstadoRecarga) {
            this.ultimoEstadoRecarga = gatilhoRecarga;
            dataset.refresh();
        }

        const props: IKanbanViewProps = {
            itens: this.ultimaListaCards,
            nomesColunas: colunasDinamicas,

            // Quando o React avisar que o card caiu na nova coluna...
            onCardDropped: (idDoCard: string, idNovoStatus: number, novoStatusName: string, novaOrdem: number) => {
                // 1. Nós salvamos os valores nas variáveis globais da classe
                this.idArrastado = idDoCard;
                this.statusDestino = idNovoStatus;
                this.novoStatusName = novoStatusName;
                this.novaOrdem = novaOrdem;
                this.ultimoEvento = "DROP";
                // 2. Avisamos o Power Apps: "Opa, uma saída de dados mudou, leia o getOutputs e rode o OnChange!"
                this.notifyOutputChanged();
            },

            onCardClick: (idInterno: string) => {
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
            novoStatusName: this.novoStatusName,
            novaOrdem: this.novaOrdem,
            ultimoEvento: this.ultimoEvento
        };
    }

    public destroy(): void {
        //void
    }
}