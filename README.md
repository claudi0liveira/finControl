# FinControl — Controle Financeiro Pessoal

Sistema completo de controle financeiro pessoal em arquivo único HTML + CSS + JS. Roda 100% no navegador, dados salvos em `localStorage`.

## Novidade: Projeção de 5 anos 🔭

Agora você pode projetar seus próximos anos copiando os dados do ano atual:

- **Dropdown no topo:** mostra ano atual + próximos 5 anos
- **Botão "5 anos":** abre uma tela com visão consolidada dos próximos 5 anos
- **Projetar tudo de uma vez:** copia o ano de referência para os próximos 5 anos
- **Itens projetados entram como pendentes:** você aprova um por um conforme acontecem
- **Badge "projeção":** identifica visualmente itens que vieram de uma projeção
- **Patrimônio acumulado:** gráfico mostra como seu patrimônio evolui ano a ano
- **Sem perder nada:** projeção apenas SOMA, nunca apaga dados existentes

## Como rodar

### Opção 1: Abrir direto no navegador

Basta dar duplo-clique em `index.html`. Funciona em qualquer navegador moderno (Chrome, Firefox, Safari, Edge).

### Opção 2: Servidor local (recomendado)

Se você tiver Python instalado:

```bash
cd fincontrol
python3 -m http.server 8000
```

Depois acesse: <http://localhost:8000>

Se você tiver Node.js:

```bash
cd fincontrol
npx serve
```

Ou com PHP:

```bash
cd fincontrol
php -S localhost:8000
```

## Funcionalidades

### Tela principal — visão anual completa

- **12 linhas (meses)** com colunas: Receita · Despesa · Diferença · Reserva · Pendência · Saldo final
- **Cada célula clicável** abre um pop-up para gerenciar os itens daquela categoria/mês
- **Clicar na linha** expande o detalhamento completo do mês
- **Sinalização semafórica automática:**
  - 🟢 **Verde:** saldo positivo + reserva guardada
  - 🟡 **Amarelo:** fechou no limite (saldo quase zero)
  - 🔴 **Vermelho:** despesa maior que receita sem reserva
- **Reserva sugerida:** mostra `~R$ X` em cinza quando há receita mas não foi guardado nada (calcula 20% — ajustável)
- **Pendências:** subtraem da diferença para chegar ao saldo final

### Status dos itens (todos editáveis)

Cada lançamento (receita, despesa, reserva ou pendência) tem 3 estados:

- ✅ **Aprovado** — conta no saldo
- ⏳ **Pendente** — não conta no saldo até aprovar (mostra badge amarelo)
- ❌ **Recusado** — fica registrado mas riscado, sem afetar cálculo

Pode-se mover entre estados a qualquer momento. Também é possível **editar** descrição/categoria/valor ou **remover** definitivamente.

### Pop-up (modal) por categoria

Ao clicar em qualquer célula, abre um modal com:

- Formulário para adicionar/editar item (descrição, categoria, valor, status)
- Lista de todos os itens cadastrados naquele mês/tipo
- Botões individuais por item: Aprovar (✓), Recusar (✗), Marcar como pendente (⏳), Editar (✎), Remover (🗑️)
- Total separado por status (aprovado/pendente)

### Tela de Insights

Botão "Insights" no topo. Mostra:

- **4 KPIs principais:** mês mais apertado, mês mais folgado, total guardado (com %), pendências
- **Ranking de gastos:** onde você mais gasta no ano (categoria 👑 destacada)
- **Fontes de receita:** ranking das origens de dinheiro
- **Gráfico evolutivo:** barras de receita/despesa + linha do saldo
- **Saúde do ano:** contadores de meses verde/amarelo/vermelho
- **Recomendações dinâmicas:** sugestões baseadas no seu padrão

### Outras features

- **Multi-ano:** seletor no topo permite navegar entre anos
- **Reserva % ajustável:** botão `%` muda o percentual sugerido
- **Exportar JSON:** baixa todos os seus dados em arquivo
- **Importar JSON:** carrega dados de um backup
- **Dark mode automático:** segue a preferência do sistema
- **Persistência:** salva automaticamente em `localStorage`
- **Atalhos:** Esc fecha modal, Enter no formulário salva

## Estrutura

```
fincontrol/
├── index.html    # Estrutura HTML
├── styles.css    # Todos os estilos
├── app.js        # Lógica do sistema
└── README.md     # Este arquivo
```

## Onde os dados ficam salvos

No `localStorage` do navegador, sob a chave `fincontrol_v3`. Isso significa:

- Os dados são salvos por navegador/dispositivo
- Não saem do seu computador
- Limpando o cache do navegador apaga os dados (faça export antes!)
- Para mover entre máquinas, use Exportar → Importar

## Customização rápida

- Mudar o ano padrão: editar `YEAR_CURRENT` em `app.js`
- Mudar a % de reserva default: editar `reservePct: 20` em `app.js`
- Mudar cores: editar variáveis CSS no topo de `styles.css`

## Browser support

Funciona em Chrome 80+, Firefox 75+, Safari 13+, Edge 80+. Sem dependências de build.
