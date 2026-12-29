# Mercado Fácil

Aplicativo mobile-first (PWA) em português brasileiro para organizar compras no supermercado, comparar preços entre diferentes mercados e calcular o melhor custo-benefício por quantidade e valor.

Funciona **100% offline** após o primeiro acesso (via Service Worker) e salva os dados automaticamente no navegador com `localStorage`, sem dependências externas ou backend.

## Funcionalidades

### 1. Lista (Compras no Supermercado)
- Resumo em tempo real com **No carrinho**, **Total estimado**, barra de progresso e **Orçamento** editável (com alerta se ultrapassar o limite).
- Adição rápida pelo nome ou formulário detalhado (categoria, quantidade, unidade `un`/`kg`/`g`/`L`/`ml`/`pct` e preço).
- Filtros por status (`Todos`, `Faltam`, `No carrinho`) e por categoria, com seção recolhível para itens já no carrinho (`Desmarcar todos` / `Limpar marcados`).
- Dica automática do menor preço encontrado quando o item também está cadastrado na aba **Mercados**.

### 2. Mercados (Comparador de Preços)
- Cadastro, edição e remoção de supermercados.
- Soma apenas os itens com preço preenchido em cada mercado, exibindo a cobertura real (ex.: `6/6 itens`), sem tratar preços faltantes como `R$ 0,00`.
- Destaca o **Melhor mercado único** (economia em `R$` e `%`) e calcula o **Menor preço de cada item** (cesta mista).
- Busca, filtro por mercado mais barato, controle de quantidade na cesta e botão **Enviar p/ Lista**.

### 3. Calculadora (Melhor Custo-Benefício)
- Compara até 5 opções em 4 modos: **Peso** (`g`/`kg` → `R$/kg` e `R$/100 g`), **Volume** (`ml`/`L` → `R$/L` e `R$/100 ml`), **Unidade** (`un` → `R$/un`) e **Metros** (`cm`/`m` → `R$/m` e `R$/10 m`).
- Campo **Emb. (×)** para multipacks (ex.: `6×350 ml`, `12×30 m`).
- Exemplos rápidos prontos, cálculo instantâneo enquanto você digita (com suporte a vírgula decimal brasileira), destaque do vencedor com **% de economia** e botão **Adicionar vencedor à Lista**.

## Estrutura de arquivos

- `index.html` — estrutura semântica da interface mobile com as 3 abas e barra de navegação inferior.
- `styles.css` — estilos mobile-first com suporte automático a tema claro e escuro.
- `app.js` — estado, persistência em `localStorage`, cálculos e interações.
- `manifest.webmanifest` — manifesto PWA para instalação na tela inicial do celular.
- `sw.js` — Service Worker cache-first para uso offline.
- `icon.svg` — ícone vetorial do aplicativo.

## Como testar localmente

Como Service Workers exigem HTTP/HTTPS, sirva a pasta com um servidor local simples:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.

## Como publicar no GitHub Pages e instalar no celular

1. No repositório do GitHub, acesse **Settings → Pages**.
2. Em **Build and deployment**, escolha **Deploy from a branch**.
3. Selecione a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
4. Aguarde alguns instantes e abra a URL gerada (`https://<usuario>.github.io/mercado-facil/`) no celular.
5. No navegador do celular, use **"Adicionar à tela inicial"** / **"Instalar aplicativo"** para usar como app.
