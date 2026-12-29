# Mercado Fácil

Aplicativo mobile-first (PWA) em português brasileiro para organizar compras no supermercado, comparar preços entre diferentes mercados e calcular o melhor custo-benefício por quantidade e valor — com visual colorido de supermercado, etiquetas amarelas de preço e corredores identificados por cor.

**App no ar:** https://mercafacil.vercel.app

Funciona **100% offline** após o primeiro acesso (via Service Worker) e salva os dados automaticamente no navegador com `localStorage`, sem dependências externas ou backend.

## Funcionalidades

### 1. Início (Visão Geral e Acesso Rápido)
- Barra de **adição rápida** integrada ao cabeçalho laranja para incluir itens na hora.
- **Resumo da Compra** com valor no carrinho, orçamento editável, barra de progresso e atalho **Abrir lista →**.
- Cartaz de destaque **MAIS BARATO HOJE** mostrando automaticamente o mercado vencedor da sua cesta e a economia estimada.
- **Atalhos rápidos** coloridos para **Lista**, **Mercados** e **Calculadora**.
- Faixa de **Corredores** por cor e prévia rápida dos itens que faltam na lista.

### 2. Lista (Compras no Supermercado)
- Resumo em tempo real com **No carrinho**, **Total estimado**, barra de progresso e **Orçamento** editável (com selo verde ou vermelho de alerta).
- Adição rápida pelo nome ou formulário detalhado (categoria, quantidade, unidade `un`/`kg`/`g`/`L`/`ml`/`pct` e preço).
- Filtros por status (`Todos`, `Faltam`, `No carrinho`) e por corredor colorido, com seções agrupadas por categoria, etiquetas amarelas de preço e seção recolhível para itens já no carrinho (`Desmarcar todos` / `Limpar marcados`).
- Dica automática do menor preço encontrado quando o item também está cadastrado na aba **Mercados**.

### 3. Mercados (Comparador de Preços)
- Cadastro, edição e remoção de supermercados com chips coloridos.
- Soma apenas os itens com preço preenchido em cada mercado, exibindo a cobertura real (ex.: `6/6 itens`), sem tratar preços faltantes como `R$ 0,00`.
- Destaca o **Melhor mercado único** (selo amarelo, economia em `R$` e `%`, barras comparativas coloridas) e calcula o **Menor preço de cada item** (cesta mista).
- Busca, filtro por mercado mais barato, selo `MENOR` em cada produto, controle de quantidade na cesta e botão **Enviar p/ Lista**.

### 4. Calculadora (Melhor Custo-Benefício)
- Compara até 5 opções em 4 modos: **Peso** (`g`/`kg` → `R$/kg` e `R$/100 g`), **Volume** (`ml`/`L` → `R$/L` e `R$/100 ml`), **Unidade** (`un` → `R$/un`) e **Metros** (`cm`/`m` → `R$/m` e `R$/10 m`).
- Campo **Emb. (×)** para multipacks (ex.: `6×350 ml`, `12×30 m`).
- Exemplos rápidos prontos, cálculo instantâneo enquanto você digita (com suporte a vírgula decimal brasileira), destaque do vencedor com **% de economia** e botão **Adicionar vencedor à Lista**.

## Estrutura de arquivos

- `index.html` — estrutura semântica da interface mobile com as 4 abas (`Início`, `Lista`, `Mercados`, `Calculadora`).
- `styles.css` — sistema visual colorido de supermercado com suporte automático a tema claro e escuro.
- `app.js` — estado, persistência em `localStorage`, cálculos, ícones de corredores e interações.
- `manifest.webmanifest` — manifesto PWA para instalação na tela inicial do celular.
- `sw.js` — Service Worker cache-first para uso offline (`mercado-facil-v2`).
- `icon.svg` — ícone vetorial do aplicativo.

## Como testar localmente

Como Service Workers exigem HTTP/HTTPS, sirva a pasta com um servidor local simples:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.
