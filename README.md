# Mercado Fácil

Aplicativo mobile-first (PWA) em português brasileiro para organizar compras no supermercado, comparar preços entre diferentes mercados e calcular o melhor custo-benefício — com visual colorido de supermercado, etiquetas amarelas de preço e corredores identificados por cor.

**App no ar:** https://mercafacil.vercel.app

Funciona **100% offline** após o primeiro acesso (via Service Worker *network-first* para código e ícones PNG otimizados para Android/iOS) e salva os dados automaticamente no navegador com `localStorage`, sem dependências externas ou backend.

## Funcionalidades

### 1. Início (Visão Geral e Acesso Rápido)
- Barra de **adição rápida com autocomplete inteligente**: sugere itens já na lista (evitando duplicados), produtos cadastrados em **Mercados** (com menor preço) e compras anteriores do **Histórico**.
- **Resumo da Compra** com valor no carrinho, orçamento editável, barra dupla (progresso de itens + uso do orçamento) e alerta antecipado quando o **Total estimado** ultrapassa o limite.
- Cartaz de destaque **MAIS BARATO HOJE** mostrando automaticamente o mercado vencedor da sua cesta e a economia estimada.
- **Atalhos rápidos** coloridos para **Lista**, **Mercados** e **Calculadora**, além de acesso direto ao **Histórico**.
- Faixa de **Corredores** por cor e prévia rápida dos itens que faltam na lista.

### 2. Lista (Múltiplas Listas, Busca e Histórico)
- **Múltiplas listas** com alternador rápido e modelos prontos (*Lista em branco*, *Básico do mês*, *Feira da semana* e *Churrasco*).
- **Busca instantânea** dentro da lista, filtros por status e por corredor colorido, e seções agrupadas por categoria com etiquetas amarelas de preço.
- **Alerta de orçamento em 3 estados**: verde (dentro do limite), âmbar (total estimado acima do limite) e vermelho (carrinho acima do limite).
- **Compartilhar (WhatsApp / Web Share)** formatado por corredor, **Colar lista em lote** (detecta quantidades, unidades e preços automaticamente) e **Finalizar compra** para salvar no **Histórico** (com opção de atualizar preços em Mercados).
- Indicador automático de **variação de preço** (`↓ -X%` / `↑ +X%`) comparado à última compra registrada.
- **Modo Mercado** no topo (botão de sol / *Screen Wake Lock API*) para manter a tela acesa enquanto percorre os corredores, além de **Desfazer** no toast ao excluir/limpar itens e aviso opcional para informar preço ao marcar item sem valor.

### 3. Mercados (Comparador de Preços)
- Cadastro, edição e remoção de supermercados com chips coloridos e **Desfazer**.
- Soma apenas os itens com preço preenchido em cada mercado, exibindo a cobertura real (ex.: `6/6 itens`), sem tratar preços faltantes como `R$ 0,00`.
- Destaca o **Melhor mercado único** (selo amarelo, economia em `R$` e `%`, barras comparativas coloridas) e calcula a **Cesta mista** (menor preço de cada item).
- Cruzamento preciso por palavras inteiras (evita falsos positivos como `"Leite Condensado"` vs `"Leite Integral"`), busca, filtro por mercado mais barato, selo `MENOR` em cada produto e envio para a lista inferindo a unidade pela embalagem.

### 4. Calculadora (Melhor Custo-Benefício)
- Compara até 5 opções em **6 modos**:
  - **Peso** (`g`/`kg` → `R$/kg` e `R$/100 g`)
  - **Volume** (`ml`/`L` → `R$/L` e `R$/100 ml`)
  - **Unidade** (`un` → `R$/un`)
  - **Metros** (`cm`/`m` → `R$/m` e `R$/10 m`)
  - **Promoção** (*Preço normal*, *Leve X Pague Y*, *% off na 2ª un.*, *Desconto %*)
  - **Rendimento** (`uso`, `lav.`, `dose`, `folha` → `R$/uso` e `R$/10 usos`)
- Exemplos rápidos prontos, cálculo instantâneo enquanto você digita (com suporte a vírgula decimal brasileira), destaque do vencedor com **% de economia** e botão **Adicionar vencedor à Lista**.

### 5. Opções, Tema e Segurança
- Seletor manual de aparência: **Automático**, **Claro** ou **Escuro**.
- **Backup em JSON** (exportar e importar com *Desfazer*).
- **Confirmação em 2 etapas** para ações destrutivas (*Restaurar dados de exemplo* e *Esvaziar lista atual*).

## Estrutura de arquivos

- `index.html` — estrutura semântica da interface mobile com as 4 abas e barra de navegação inferior.
- `styles.css` — sistema visual colorido de supermercado, tema claro/escuro/automático e acessibilidade (`prefers-reduced-motion`).
- `app.js` — estado com migração automática da v1, persistência em `localStorage`, cálculos puros, autocomplete, Wake Lock e interações.
- `manifest.webmanifest` — manifesto PWA com ícones PNG (`192×192`, `512×512`) e SVG.
- `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — ícones vetorial e PNG (Android/iOS).
- `sw.js` — Service Worker `mercado-facil-v3` (*network-first* para código, *cache-first* para ícones).
- `tests/app.test.js` — testes unitários automatizados com `node:test`.

## Como testar localmente

Executar testes unitários:

```bash
node --test tests/app.test.js
```

Servir o app localmente (Service Workers exigem HTTP/HTTPS):

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.
