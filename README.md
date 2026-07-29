# Smart Kanban Pipeline (PCF)

![Demonstração do Kanban Board](Demo_Board.jpg)

Um componente personalizado (Power Apps Component Framework) que traz a experiência fluida de um quadro Kanban (estilo Trello/Jira) para dentro do Power Apps.

Desenvolvido para superar as limitações do *Drag-and-Drop* nativo do Canvas App, este componente utiliza uma **Arquitetura Híbrida de Delegação**: o PCF (React) gerencia a interface complexa e a movimentação em tempo real via *Optimistic UI*, enquanto delega a responsabilidade de salvar no banco de dados para o Power Apps (Low-Code) através da propriedade `OnChange`.

## 🚀 Funcionalidades Principais

- **Drag-and-Drop Fluido:** Construído sobre o motor `@hello-pangea/dnd`, garantindo uma física de arrasto suave, detecção de colisão inteligente e animações de queda.
- **Raias Dinâmicas (White-label):** As colunas do Kanban não são fixas no código. O *Maker* pode definir as raias diretamente no painel do Power Apps, digitando os nomes separados por vírgula (ex: `Novo,Em Andamento,Concluído`).
- **Normalização de Dados (Relacional):** O componente não trafega o nome da coluna em formato de texto para o banco. Ele calcula dinamicamente o `Index` (ID Numérico) da coluna destino, permitindo uma modelagem de dados altamente normalizada no Dataverse ou SQL.
- **Optimistic UI:** O estado visual do card é atualizado instantaneamente no navegador usando `useState`, sem aguardar a requisição assíncrona do servidor, evitando engasgos na tela.
- **Design Corporativo:** Utilização dos componentes `DocumentCard` e da tipografia nativa do Fluent UI v8 para consistência visual com o ecossistema Microsoft.

## 🧠 Como funciona a Arquitetura de Delegação?

Em vez de codificar requisições de API complexas dentro do PCF, utilizamos o padrão de saídas interligadas (*Bound Properties*):
1. O usuário solta o card em uma nova coluna.
2. O React altera a tela e envia o `ID do Card` e o `ID do Novo Status` para o `index.ts`.
3. O `index.ts` atualiza as propriedades de saída e aciona o `notifyOutputChanged()`.
4. O Power Apps detecta a mudança, dispara a função `OnChange` do componente e executa o `Patch` nativo.

## ⚙️ Como Configurar no Power Apps

1. **Items:** Adicione a sua Tabela ou Coleção na propriedade `Items` do componente.
2. **Configuração das Colunas (Input):** No painel de propriedades, preencha `Nomes das Colunas` com as fases do seu pipeline separadas por vírgula.
3. **Mapeamento do Dataset:** Mapeie as seguintes colunas da sua tabela:
   - `Coluna de ID` (Identificador Único)
   - `Coluna de Título` (Texto principal do card)
   - `Coluna de Descrição` (Texto secundário)
   - `Coluna de Status` (Nome do status atual para filtro)
   - `Coluna de ID do Status` (Número inteiro indicando o status)
4. **O Evento de Salvamento:** Na propriedade `OnChange` do componente, insira a fórmula para salvar no banco:
   ```powerapps
   Patch(
       SuaTabela;
       LookUp(SuaTabela; ID = KanbanBoard1.itemArrastadoId);
       { ID_Status: KanbanBoard1.novoStatus }
   )

## 🛠️ Tecnologias Utilizadas

- Power Apps Component Framework (Template: `dataset`)
- React (Hooks, Context, State)
- TypeScript
- @hello-pangea/dnd (Drag and Drop Engine)
- @fluentui/react v8

## 💻 Comandos de Desenvolvimento
Certifique-se de ter o Node.js e a Power Platform CLI instalados.
  ```bash
# Instalar dependências (nota: a lib dnd exige a versão legada para o React 16)
npm install
npm install @hello-pangea/dnd@16.6.0

# Iniciar o ambiente de teste local
npm start

# Compilar o código para produção
npm run build

# Autenticar no ambiente Microsoft (Substitua pela sua URL)
pac auth create --url https://SUA_URL.crm.dynamics.com

# Fazer o deploy do PCF para o Dataverse
pac pcf push --publisher-prefix dev
