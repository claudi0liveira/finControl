// ============================================================
// FinControl — Sistema de Controle Financeiro Pessoal
// ============================================================

// ============ CONSTANTES ============
const YEAR_CURRENT = new Date().getFullYear();
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const MESES_CURTOS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

const TIPO_LABELS = {
  receitas: { title: 'Receitas', icon: 'ti-trending-up', color: 'var(--green)', textColor: 'var(--green-dark)', bgColor: 'var(--bg-success)', placeholder: 'Ex: Salário, Freelance' },
  despesas: { title: 'Despesas', icon: 'ti-trending-down', color: 'var(--red)', textColor: 'var(--red-dark)', bgColor: 'var(--bg-danger)', placeholder: 'Ex: Aluguel, Mercado' },
  reservas: { title: 'Reservas (guardar)', icon: 'ti-pig-money', color: 'var(--blue)', textColor: 'var(--blue-dark)', bgColor: 'var(--bg-info)', placeholder: 'Ex: Viagem, Emergência' },
  pendencias: { title: 'Pendências (dívidas)', icon: 'ti-clock', color: 'var(--amber)', textColor: 'var(--amber-dark)', bgColor: 'var(--bg-warning)', placeholder: 'Ex: Cartão, Empréstimo' }
};

// ============ ESTADO ============
const state = {
  year: YEAR_CURRENT,
  view: 'main',
  data: {}, // { '2026-01': { receitas: [...], despesas: [...], reservas: [...], pendencias: [...] } }
  expanded: null, // índice do mês expandido
  reservePct: 20,
  modal: null
};

// Cada item: { id, description, category, amount, status: 'approved' | 'pending' | 'rejected' }

// ============ PERSISTÊNCIA ============
const STORAGE_KEY = 'fincontrol_v3';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.data = parsed.data || {};
      state.reservePct = parsed.reservePct ?? 20;
      state.year = parsed.year || YEAR_CURRENT;
    }
  } catch (e) {
    console.error('Erro ao carregar dados:', e);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      data: state.data,
      reservePct: state.reservePct,
      year: state.year
    }));
  } catch (e) {
    console.error('Erro ao salvar dados:', e);
    showToast('Erro ao salvar dados', 'error');
  }
}

// ============ HELPERS ============
const monthKey = (mIdx, year = state.year) => `${year}-${String(mIdx+1).padStart(2,'0')}`;

const emptyMonth = () => ({ receitas: [], despesas: [], reservas: [], pendencias: [] });

function getMonth(mIdx) {
  const k = monthKey(mIdx);
  if (!state.data[k]) state.data[k] = emptyMonth();
  return state.data[k];
}

const fmt = v => 'R$ ' + (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtCompact = v => {
  const n = v || 0;
  if (Math.abs(n) >= 10000) return 'R$ ' + (n/1000).toFixed(1).replace('.0','') + 'k';
  return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
};

// Soma apenas itens aprovados (default) ou um status específico
function sum(arr, status = 'approved') {
  return arr.filter(x => (x.status || 'approved') === status).reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
}

function countByStatus(arr, status) {
  return arr.filter(x => (x.status || 'approved') === status).length;
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ============ CÁLCULOS ============
function calcMonth(mIdx) {
  const m = getMonth(mIdx);
  const totalReceitas = sum(m.receitas);
  const totalDespesas = sum(m.despesas);
  const totalReservas = sum(m.reservas);
  const totalPendencias = sum(m.pendencias);
  const pendingReceitas = sum(m.receitas, 'pending');
  const pendingDespesas = sum(m.despesas, 'pending');

  const diferenca = totalReceitas - totalDespesas;
  const saldoFinal = diferenca - totalReservas - totalPendencias;
  const reservaSugerida = totalReceitas * (state.reservePct / 100);

  let status = 'neutro';
  if (totalReceitas === 0 && totalDespesas === 0) {
    status = 'neutro';
  } else if (totalDespesas > totalReceitas && totalReservas === 0) {
    status = 'vermelho';
  } else if (saldoFinal > 0 && totalReservas > 0) {
    status = 'verde';
  } else if (saldoFinal >= 0 && saldoFinal < 50) {
    status = 'amarelo';
  } else if (saldoFinal > 0) {
    status = 'verde';
  } else {
    status = 'amarelo';
  }

  return {
    totalReceitas, totalDespesas, totalReservas, totalPendencias,
    pendingReceitas, pendingDespesas,
    diferenca, saldoFinal, reservaSugerida, status
  };
}

// ============ TOAST ============
function showToast(msg, type = 'default') {
  const root = document.getElementById('toast-root');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  const icon = type === 'success' ? 'ti-check' : type === 'error' ? 'ti-alert-circle' : 'ti-info-circle';
  t.innerHTML = `<i class="ti ${icon}"></i>${msg}`;
  root.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateY(10px)';
    t.style.transition = 'all 0.2s';
    setTimeout(() => t.remove(), 200);
  }, 2500);
}

// ============ PROJEÇÃO DE ANOS FUTUROS ============
function getYearsWithData() {
  return [...new Set(Object.keys(state.data).map(k => parseInt(k.split('-')[0])))].sort((a,b) => b - a);
}

function yearHasAnyData(year) {
  for (let m = 0; m < 12; m++) {
    const k = `${year}-${String(m+1).padStart(2,'0')}`;
    const data = state.data[k];
    if (data && (data.receitas?.length || data.despesas?.length || data.reservas?.length || data.pendencias?.length)) {
      return true;
    }
  }
  return false;
}

function projectFromYear(sourceYear, targetYear) {
  if (sourceYear === targetYear) {
    showToast('Selecione um ano de origem diferente', 'error');
    return;
  }

  if (yearHasAnyData(targetYear)) {
    if (!confirm(`O ano ${targetYear} já tem dados. Deseja SOMAR os dados de ${sourceYear} aos existentes? (clique Cancelar para abortar)`)) {
      return;
    }
  }

  let itemsCopied = 0;
  for (let m = 0; m < 12; m++) {
    const sourceKey = `${sourceYear}-${String(m+1).padStart(2,'0')}`;
    const targetKey = `${targetYear}-${String(m+1).padStart(2,'0')}`;
    const sourceMonth = state.data[sourceKey];
    if (!sourceMonth) continue;

    if (!state.data[targetKey]) state.data[targetKey] = emptyMonth();
    const targetMonth = state.data[targetKey];

    ['receitas', 'despesas', 'reservas', 'pendencias'].forEach(type => {
      (sourceMonth[type] || []).forEach(item => {
        // Só copia itens aprovados ou todos? Vamos copiar todos exceto recusados
        if (item.status === 'rejected') return;
        targetMonth[type].push({
          id: uid(),
          description: item.description,
          category: item.category,
          amount: item.amount,
          status: 'pending', // tudo projetado entra como pendente
          projected: true,    // marca como projeção
          projectedFrom: sourceYear
        });
        itemsCopied++;
      });
    });
  }

  saveState();
  showToast(`${itemsCopied} itens projetados de ${sourceYear} para ${targetYear}`, 'success');
  render();
}

window.openProjectionDialog = function() {
  const yearsWithData = getYearsWithData().filter(y => y !== state.year);
  if (yearsWithData.length === 0) {
    showToast('Nenhum ano com dados para projetar. Cadastre dados primeiro.', 'error');
    return;
  }

  const yearStr = yearsWithData.length === 1
    ? String(yearsWithData[0])
    : prompt(`De qual ano você quer copiar os dados para ${state.year}?\n\nAnos disponíveis: ${yearsWithData.join(', ')}`, String(yearsWithData[0]));

  if (!yearStr) return;
  const sourceYear = parseInt(yearStr);
  if (!yearsWithData.includes(sourceYear)) {
    showToast('Ano inválido', 'error');
    return;
  }

  projectFromYear(sourceYear, state.year);
};

window.clearProjection = function() {
  if (!confirm(`Apagar TODOS os dados do ano ${state.year}? Esta ação não pode ser desfeita.`)) return;
  for (let m = 0; m < 12; m++) {
    const k = `${state.year}-${String(m+1).padStart(2,'0')}`;
    delete state.data[k];
  }
  saveState();
  showToast(`Ano ${state.year} limpo`, 'default');
  render();
};

// ============ RENDER PRINCIPAL ============
function render() {
  if (state.view === 'insights') return renderInsights();
  if (state.view === 'projection') return renderProjectionView();
  return renderMain();
}

function renderHeader() {
  const yearsWithData = Object.keys(state.data).map(k => k.split('-')[0]).filter((v,i,a) => a.indexOf(v) === i).map(Number);
  // Mostra: ano atual, 5 anos no futuro, todos os anos com dados, ano selecionado
  const futureYears = [];
  for (let i = 0; i <= 5; i++) futureYears.push(YEAR_CURRENT + i);
  const allYears = new Set([...yearsWithData, ...futureYears, state.year]);
  const yearOptions = [...allYears].sort((a,b) => a - b);

  const isFuture = state.year > YEAR_CURRENT;
  const isPast = state.year < YEAR_CURRENT;
  const yearHasData = yearsWithData.includes(state.year);

  return `
    <div class="header">
      <div class="header-brand">
        <div class="header-logo">
          <i class="ti ti-wallet"></i>
        </div>
        <div>
          <div class="header-title">
            FinControl
            ${isFuture ? '<span class="year-badge future"><i class="ti ti-telescope"></i> projeção</span>' : ''}
            ${isPast ? '<span class="year-badge past"><i class="ti ti-history"></i> histórico</span>' : ''}
          </div>
          <div class="header-subtitle">
            ${isFuture ? `Visualizando proje\u00e7\u00e3o para ${state.year} (${state.year - YEAR_CURRENT} ${state.year - YEAR_CURRENT === 1 ? 'ano' : 'anos'} a frente)` : `Vis\u00e3o anual \u00b7 Reserva sugerida: ${state.reservePct}% da receita`}
          </div>
        </div>
      </div>
      <div class="header-actions">
        <select id="year-selector" onchange="changeYear(this.value)" style="width: auto; height: 32px; font-size: 13px;">
          ${yearOptions.map(y => {
            const hasData = yearsWithData.includes(y);
            const label = y === YEAR_CURRENT ? `${y} (atual)` : y > YEAR_CURRENT ? `${y} ${hasData ? '·' : '·  vazio'}` : `${y}`;
            return `<option value="${y}" ${y === state.year ? 'selected' : ''}>${label}</option>`;
          }).join('')}
        </select>
        ${isFuture && !yearHasData ? `<button class="project-btn" onclick="openProjectionDialog()" title="Copiar dados de outro ano para este"><i class="ti ti-copy"></i>Projetar</button>` : ''}
        ${isFuture && yearHasData ? `<button onclick="clearProjection()" title="Limpar este ano projetado"><i class="ti ti-eraser"></i>Limpar</button>` : ''}
        <button onclick="changeReservePct()"><i class="ti ti-percentage"></i>${state.reservePct}%</button>
        <button onclick="state.view='main'; render();" class="${state.view === 'main' ? 'active' : ''}"><i class="ti ti-table"></i>Tabela</button>
        <button onclick="state.view='insights'; render();" class="${state.view === 'insights' ? 'active' : ''}"><i class="ti ti-bulb"></i>Insights</button>
        <button onclick="state.view='projection'; render();" class="${state.view === 'projection' ? 'active' : ''}"><i class="ti ti-telescope"></i>5 anos</button>
        <button onclick="exportData()" title="Exportar JSON"><i class="ti ti-download"></i></button>
        <button onclick="importData()" title="Importar JSON"><i class="ti ti-upload"></i></button>
      </div>
    </div>
  `;
}

// ============ TELA PRINCIPAL ============
function renderMain() {
  const monthsCalc = MESES.map((_, i) => calcMonth(i));

  const totalAnual = monthsCalc.reduce((acc, m) => ({
    receitas: acc.receitas + m.totalReceitas,
    despesas: acc.despesas + m.totalDespesas,
    reservas: acc.reservas + m.totalReservas,
    pendencias: acc.pendencias + m.totalPendencias,
    saldo: acc.saldo + m.saldoFinal
  }), { receitas: 0, despesas: 0, reservas: 0, pendencias: 0, saldo: 0 });

  const pendingAnual = monthsCalc.reduce((s, m) => s + m.pendingReceitas + m.pendingDespesas, 0);

  document.getElementById('app').innerHTML = `
    ${renderHeader()}

    <div class="kpi-grid">
      ${kpiCard('Receitas no ano', fmt(totalAnual.receitas), 'var(--green-dark)', 'ti-trending-up')}
      ${kpiCard('Despesas no ano', fmt(totalAnual.despesas), 'var(--red-dark)', 'ti-trending-down')}
      ${kpiCard('Guardado', fmt(totalAnual.reservas), 'var(--blue-dark)', 'ti-pig-money')}
      ${kpiCard('Pendências', fmt(totalAnual.pendencias), 'var(--amber-dark)', 'ti-clock')}
      ${kpiCard('Saldo final', (totalAnual.saldo < 0 ? '-' : '') + fmt(totalAnual.saldo), totalAnual.saldo >= 0 ? 'var(--green-dark)' : 'var(--red-dark)', 'ti-wallet')}
    </div>

    ${pendingAnual > 0 ? `
      <div class="modal-banner warning" style="margin-bottom: 12px;">
        <i class="ti ti-clock-exclamation"></i> Você tem ${fmt(pendingAnual)} em itens <strong>pendentes</strong> aguardando aprovação. Eles não contam no saldo até serem aprovados.
      </div>
    ` : ''}

    <div class="year-table">
      <div class="table-header">
        <div>Mês</div>
        <div>Receita</div>
        <div>Despesa</div>
        <div>Diferença</div>
        <div>Reserva</div>
        <div>Pendência</div>
        <div>Saldo final</div>
        <div></div>
      </div>
      ${MESES.map((_, i) => renderMonthRow(i, monthsCalc[i])).join('')}
    </div>

    <div class="legend">
      <div class="legend-item"><span class="legend-dot" style="background: var(--green);"></span>Saldo positivo com reserva</div>
      <div class="legend-item"><span class="legend-dot" style="background: var(--amber);"></span>Fechou no limite</div>
      <div class="legend-item"><span class="legend-dot" style="background: var(--red);"></span>Despesa &gt; receita sem reserva</div>
      <div class="legend-item"><i class="ti ti-info-circle"></i> Clique em qualquer valor para editar</div>
    </div>
  `;
}

function kpiCard(label, value, color, icon) {
  return `
    <div class="kpi">
      <div class="kpi-label"><i class="ti ${icon}"></i>${label}</div>
      <div class="kpi-value" style="color: ${color};">${value}</div>
    </div>
  `;
}

function renderMonthRow(idx, calc) {
  const isExpanded = state.expanded === idx;
  const m = getMonth(idx);

  return `
    <div class="month-row">
      <div class="month-row-main status-${calc.status}" onclick="toggleExpand(${idx})">
        <div class="month-name">
          <div>${MESES_CURTOS[idx]}</div>
          <div class="year">${state.year}</div>
        </div>

        <div>
          <button class="field-btn field-receita ${calc.totalReceitas > 0 ? 'has-value' : ''}" onclick="event.stopPropagation(); openModal(${idx}, 'receitas')">
            ${calc.totalReceitas > 0 ? fmtCompact(calc.totalReceitas) : '+ adicionar'}
            ${calc.pendingReceitas > 0 ? `<span class="status-badge pending" style="margin-left: 4px;">${countByStatus(m.receitas, 'pending')}</span>` : ''}
          </button>
        </div>

        <div>
          <button class="field-btn field-despesa ${calc.totalDespesas > 0 ? 'has-value' : ''}" onclick="event.stopPropagation(); openModal(${idx}, 'despesas')">
            ${calc.totalDespesas > 0 ? fmtCompact(calc.totalDespesas) : '+ adicionar'}
            ${calc.pendingDespesas > 0 ? `<span class="status-badge pending" style="margin-left: 4px;">${countByStatus(m.despesas, 'pending')}</span>` : ''}
          </button>
        </div>

        <div class="field-static ${calc.diferenca >= 0 ? 'positive' : 'negative'}">
          ${(calc.diferenca < 0 ? '-' : '') + fmtCompact(calc.diferenca)}
        </div>

        <div>
          <button class="field-btn field-reserva ${calc.totalReservas > 0 ? 'has-value' : (calc.reservaSugerida > 0 ? 'suggested' : '')}" onclick="event.stopPropagation(); openModal(${idx}, 'reservas')" title="Reserva sugerida: ${fmt(calc.reservaSugerida)}">
            ${calc.totalReservas > 0 ? fmtCompact(calc.totalReservas) : (calc.reservaSugerida > 0 ? '~' + fmtCompact(calc.reservaSugerida) : '+ guardar')}
          </button>
        </div>

        <div>
          <button class="field-btn field-pendencia ${calc.totalPendencias > 0 ? 'has-value' : ''}" onclick="event.stopPropagation(); openModal(${idx}, 'pendencias')" title="Dívidas em aberto. Subtraem da diferença.">
            ${calc.totalPendencias > 0 ? fmtCompact(calc.totalPendencias) : '+ dívida'}
          </button>
        </div>

        <div class="field-static saldo-final ${calc.saldoFinal >= 0 ? 'positive' : 'negative'}">
          ${(calc.saldoFinal < 0 ? '-' : '') + fmtCompact(calc.saldoFinal)}
        </div>

        <div class="expand-chevron">
          <i class="ti ${isExpanded ? 'ti-chevron-up' : 'ti-chevron-down'}"></i>
        </div>
      </div>

      ${isExpanded ? renderExpandedDetail(idx, m, calc) : ''}
    </div>
  `;
}

function renderExpandedDetail(idx, m, calc) {
  return `
    <div class="month-expanded">
      <div class="detail-grid">
        ${detailColumn('Receitas', m.receitas, idx, 'receitas', calc)}
        ${detailColumn('Despesas', m.despesas, idx, 'despesas', calc)}
        ${detailColumn('Reservas', m.reservas, idx, 'reservas', calc)}
        ${detailColumn('Pendências', m.pendencias, idx, 'pendencias', calc)}
      </div>

      ${calc.totalReceitas > 0 || calc.totalDespesas > 0 ? `
        <div class="detail-calc">
          <strong>Cálculo do saldo:</strong>
          ${fmtCompact(calc.totalReceitas)} (receitas) − ${fmtCompact(calc.totalDespesas)} (despesas) = ${fmtCompact(calc.diferenca)} (diferença)
          − ${fmtCompact(calc.totalReservas)} (reservas) − ${fmtCompact(calc.totalPendencias)} (pendências) =
          <strong>${(calc.saldoFinal < 0 ? '-' : '') + fmtCompact(calc.saldoFinal)}</strong>
          ${calc.reservaSugerida > 0 && calc.totalReservas < calc.reservaSugerida ? `<br><span style="color: var(--text-info);"><i class="ti ti-bulb"></i> Sugestão: guardar ${fmt(calc.reservaSugerida)} (${state.reservePct}% da receita)</span>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

function detailColumn(title, items, mIdx, type, calc) {
  const cfg = TIPO_LABELS[type];

  return `
    <div>
      <div class="detail-col-header">
        <div class="detail-col-title col-${type}">${title}</div>
        <div class="detail-col-actions">
          <button onclick="event.stopPropagation(); openModal(${mIdx}, '${type}')" title="Gerenciar"><i class="ti ti-edit"></i></button>
          <button onclick="event.stopPropagation(); quickAdd(${mIdx}, '${type}')" title="Adicionar rápido"><i class="ti ti-plus"></i></button>
        </div>
      </div>
      ${items.length === 0 ? `
        <div class="detail-empty">
          ${type === 'reservas' && calc.reservaSugerida > 0 ? `Sugestão: guardar ${fmtCompact(calc.reservaSugerida)}` : 'Nada registrado'}
        </div>
      ` : items.map(item => detailItem(item, mIdx, type)).join('')}
    </div>
  `;
}

function detailItem(item, mIdx, type) {
  const cfg = TIPO_LABELS[type];
  const status = item.status || 'approved';
  const canApprove = status === 'pending';

  return `
    <div class="detail-item status-${status}" data-id="${item.id}">
      <div class="detail-item-info">
        <div class="detail-item-desc">
          ${item.description}
          ${item.projected ? `<span class="status-badge projected" title="Projetado de ${item.projectedFrom}"><i class="ti ti-telescope" style="font-size: 9px;"></i> projeção</span>` : ''}
          ${status === 'pending' && !item.projected ? '<span class="status-badge pending">pendente</span>' : ''}
          ${status === 'rejected' ? '<span class="status-badge rejected">recusado</span>' : ''}
        </div>
        ${item.category ? `<div class="detail-item-cat">${item.category}</div>` : ''}
      </div>
      <div class="detail-item-amount" style="color: ${cfg.textColor};">${fmtCompact(item.amount)}</div>
      <div class="detail-item-actions">
        ${canApprove ? `<button class="approve" onclick="event.stopPropagation(); approveItem(${mIdx}, '${type}', '${item.id}')" title="Aprovar"><i class="ti ti-check"></i></button>` : ''}
        ${status !== 'rejected' && status === 'pending' ? `<button class="reject" onclick="event.stopPropagation(); rejectItem(${mIdx}, '${type}', '${item.id}')" title="Recusar"><i class="ti ti-x"></i></button>` : ''}
        ${status === 'rejected' || status === 'approved' ? `<button onclick="event.stopPropagation(); togglePending(${mIdx}, '${type}', '${item.id}')" title="Marcar como pendente"><i class="ti ti-clock"></i></button>` : ''}
        <button onclick="event.stopPropagation(); openEditInline(${mIdx}, '${type}', '${item.id}')" title="Editar"><i class="ti ti-edit"></i></button>
        <button onclick="event.stopPropagation(); deleteItem(${mIdx}, '${type}', '${item.id}')" title="Remover"><i class="ti ti-trash"></i></button>
      </div>
    </div>
  `;
}

// ============ AÇÕES DA TABELA ============
window.toggleExpand = function(idx) {
  state.expanded = state.expanded === idx ? null : idx;
  render();
};

window.changeReservePct = function() {
  const v = prompt('Qual % da receita você quer guardar como reserva sugerida?\n(0 a 100)', state.reservePct);
  if (v === null) return;
  const n = parseFloat(v);
  if (!isNaN(n) && n >= 0 && n <= 100) {
    state.reservePct = n;
    saveState();
    render();
    showToast(`Reserva sugerida ajustada para ${n}%`, 'success');
  } else {
    showToast('Valor inválido', 'error');
  }
};

window.changeYear = function(y) {
  state.year = parseInt(y);
  state.expanded = null;
  saveState();
  render();
};

window.quickAdd = function(mIdx, type) {
  openModal(mIdx, type);
};

// ============ APROVAÇÃO E REJEIÇÃO ============
window.approveItem = function(mIdx, type, id) {
  const m = getMonth(mIdx);
  const item = m[type].find(i => i.id === id);
  if (item) {
    item.status = 'approved';
    saveState();
    showToast('Item aprovado', 'success');
    render();
  }
};

window.rejectItem = function(mIdx, type, id) {
  const m = getMonth(mIdx);
  const item = m[type].find(i => i.id === id);
  if (item) {
    item.status = 'rejected';
    saveState();
    showToast('Item recusado', 'default');
    render();
  }
};

window.togglePending = function(mIdx, type, id) {
  const m = getMonth(mIdx);
  const item = m[type].find(i => i.id === id);
  if (item) {
    item.status = 'pending';
    saveState();
    showToast('Marcado como pendente', 'default');
    render();
  }
};

window.deleteItem = function(mIdx, type, id) {
  if (!confirm('Remover este item permanentemente?')) return;
  const m = getMonth(mIdx);
  m[type] = m[type].filter(i => i.id !== id);
  saveState();
  showToast('Item removido', 'default');
  if (state.modal && state.modal.month === mIdx && state.modal.type === type) {
    renderModal();
  } else {
    render();
  }
};

window.openEditInline = function(mIdx, type, id) {
  openModal(mIdx, type, id);
};

// ============ MODAL ============
window.openModal = function(mIdx, type, editingId = null) {
  state.modal = { month: mIdx, type, editingId };
  state.expanded = mIdx; // expande o mês quando abre modal
  renderModal();
};

window.closeModal = function() {
  state.modal = null;
  document.getElementById('modal-root').innerHTML = '';
  render();
};

function renderModal() {
  if (!state.modal) {
    document.getElementById('modal-root').innerHTML = '';
    return;
  }

  const { month, type, editingId } = state.modal;
  const m = getMonth(month);
  const items = m[type];
  const cfg = TIPO_LABELS[type];
  const calc = calcMonth(month);

  const editingItem = editingId ? items.find(i => i.id === editingId) : null;

  const totals = {
    approved: sum(items, 'approved'),
    pending: sum(items, 'pending'),
    rejected: sum(items, 'rejected')
  };

  document.getElementById('modal-root').innerHTML = `
    <div class="modal-overlay" onclick="if (event.target === this) closeModal()">
      <div class="modal">
        <div class="modal-header">
          <div>
            <div class="modal-title">
              <i class="ti ${cfg.icon}" style="color: ${cfg.color};"></i>${cfg.title}
            </div>
            <div class="modal-subtitle">${MESES[month]} ${state.year}</div>
          </div>
          <button class="icon-only ghost" onclick="closeModal()"><i class="ti ti-x"></i></button>
        </div>

        ${type === 'reservas' && calc.reservaSugerida > 0 ? `
          <div class="modal-banner info">
            <i class="ti ti-bulb"></i> <strong>Sugestão:</strong> guardar ${fmt(calc.reservaSugerida)} este mês (${state.reservePct}% de ${fmtCompact(calc.totalReceitas)} de receita)
          </div>
        ` : ''}

        ${type === 'pendencias' ? `
          <div class="modal-banner warning">
            <i class="ti ti-info-circle"></i> Dívidas em aberto (parcelas, empréstimos). O valor é subtraído da diferença para chegar ao saldo final.
          </div>
        ` : ''}

        <div class="modal-form">
          <div class="modal-form-title">
            ${editingId ? '<i class="ti ti-edit"></i> Editando item' : '<i class="ti ti-plus"></i> Adicionar novo'}
          </div>
          <div class="form-row">
            <input type="text" id="m-desc" placeholder="${cfg.placeholder}" value="${editingItem ? escapeAttr(editingItem.description) : ''}" />
            <input type="text" id="m-cat" placeholder="Categoria" value="${editingItem ? escapeAttr(editingItem.category || '') : ''}" />
            <input type="number" id="m-amt" placeholder="Valor R$" step="0.01" value="${editingItem ? editingItem.amount : ''}" />
          </div>
          <div style="margin-bottom: 10px;">
            <label style="font-size: 12px; color: var(--text-secondary); display: flex; align-items: center; gap: 8px;">
              Status inicial:
              <select id="m-status" style="width: auto; height: 30px; font-size: 12px;">
                <option value="approved" ${editingItem?.status === 'approved' ? 'selected' : (!editingItem ? 'selected' : '')}>Aprovado</option>
                <option value="pending" ${editingItem?.status === 'pending' ? 'selected' : ''}>Pendente (aguardando aprovação)</option>
                <option value="rejected" ${editingItem?.status === 'rejected' ? 'selected' : ''}>Recusado</option>
              </select>
            </label>
          </div>
          <div class="form-actions">
            <button class="primary" onclick="saveModalItem()">
              <i class="ti ${editingId ? 'ti-check' : 'ti-plus'}"></i>
              ${editingId ? 'Atualizar' : 'Adicionar'}
            </button>
            ${editingId ? `<button onclick="cancelEdit()">Cancelar</button>` : ''}
          </div>
        </div>

        <div class="modal-list-header">
          <span>Itens cadastrados (${items.length})</span>
          <span>
            Aprovado: ${fmtCompact(totals.approved)}
            ${totals.pending > 0 ? `· Pendente: ${fmtCompact(totals.pending)}` : ''}
          </span>
        </div>

        ${items.length === 0 ? `
          <div class="modal-empty">Nenhum item cadastrado. Adicione o primeiro acima.</div>
        ` : `
          <div class="modal-list">
            ${items.map(item => modalItem(item, month, type)).join('')}
          </div>
        `}

        <button class="modal-close" onclick="closeModal()">Fechar</button>
      </div>
    </div>
  `;

  // Focus no primeiro input
  setTimeout(() => {
    const el = document.getElementById('m-desc');
    if (el && !editingId) el.focus();
  }, 50);
}

function modalItem(item, mIdx, type) {
  const cfg = TIPO_LABELS[type];
  const status = item.status || 'approved';

  return `
    <div class="modal-item ${status}">
      <div class="modal-item-info">
        <div class="modal-item-desc">
          ${item.description}
          ${item.projected ? `<span class="status-badge projected" title="Projetado de ${item.projectedFrom}"><i class="ti ti-telescope" style="font-size: 9px;"></i> projeção</span>` : ''}
          ${status === 'pending' && !item.projected ? '<span class="status-badge pending">pendente</span>' : ''}
          ${status === 'rejected' ? '<span class="status-badge rejected">recusado</span>' : ''}
          ${status === 'approved' && !item.projected ? '<span class="status-badge approved">aprovado</span>' : ''}
        </div>
        ${item.category ? `<div class="modal-item-cat">${item.category}</div>` : ''}
      </div>
      <div class="modal-item-amount" style="color: ${cfg.textColor};">${fmt(item.amount)}</div>
      <div class="modal-item-actions">
        ${status !== 'approved' ? `<button class="approve" onclick="approveItem(${mIdx}, '${type}', '${item.id}'); renderModal();" title="Aprovar"><i class="ti ti-check" style="color: var(--green-dark);"></i></button>` : ''}
        ${status !== 'rejected' ? `<button onclick="rejectItem(${mIdx}, '${type}', '${item.id}'); renderModal();" title="Recusar"><i class="ti ti-x" style="color: var(--red-dark);"></i></button>` : ''}
        ${status !== 'pending' ? `<button onclick="togglePending(${mIdx}, '${type}', '${item.id}'); renderModal();" title="Marcar como pendente"><i class="ti ti-clock" style="color: var(--amber-dark);"></i></button>` : ''}
        <button onclick="openModal(${mIdx}, '${type}', '${item.id}')" title="Editar"><i class="ti ti-edit"></i></button>
        <button onclick="deleteItem(${mIdx}, '${type}', '${item.id}')" title="Remover"><i class="ti ti-trash" style="color: var(--red-dark);"></i></button>
      </div>
    </div>
  `;
}

window.renderModal = renderModal;

window.saveModalItem = function() {
  const desc = document.getElementById('m-desc').value.trim();
  const cat = document.getElementById('m-cat').value.trim();
  const amt = parseFloat(document.getElementById('m-amt').value);
  const status = document.getElementById('m-status').value;

  if (!desc) { showToast('Informe uma descrição', 'error'); return; }
  if (!amt || amt <= 0) { showToast('Informe um valor válido', 'error'); return; }

  const { month, type, editingId } = state.modal;
  const m = getMonth(month);

  if (editingId) {
    const item = m[type].find(i => i.id === editingId);
    if (item) {
      item.description = desc;
      item.category = cat;
      item.amount = amt;
      item.status = status;
      showToast('Item atualizado', 'success');
    }
    state.modal.editingId = null;
  } else {
    m[type].push({
      id: uid(),
      description: desc,
      category: cat,
      amount: amt,
      status
    });
    showToast('Item adicionado', 'success');
  }

  saveState();
  renderModal();
};

window.cancelEdit = function() {
  state.modal.editingId = null;
  renderModal();
};

// ============ INSIGHTS VIEW ============
function renderInsights() {
  const monthsCalc = MESES.map((_, i) => calcMonth(i));
  const meusesComDados = monthsCalc.map((c, i) => ({ ...c, idx: i })).filter(c => c.totalReceitas > 0 || c.totalDespesas > 0);

  if (meusesComDados.length === 0) {
    document.getElementById('app').innerHTML = `
      ${renderHeader()}
      <div class="empty-state">
        <i class="ti ti-mood-empty"></i>
        <p>Adicione receitas e despesas para ver os insights do ano.</p>
        <button class="primary" style="margin-top: 16px;" onclick="state.view='main'; render();">Voltar para a tabela</button>
      </div>
    `;
    return;
  }

  const maisApertado = meusesComDados.reduce((min, c) => c.saldoFinal < min.saldoFinal ? c : min);
  const maisFolgado = meusesComDados.reduce((max, c) => c.saldoFinal > max.saldoFinal ? c : max);

  // Categorias agregadas
  const categoriasGasto = {};
  const categoriasReceita = {};
  Object.entries(state.data).forEach(([k, m]) => {
    if (!k.startsWith(String(state.year))) return;
    (m.despesas || []).filter(d => (d.status || 'approved') === 'approved').forEach(d => {
      const cat = (d.category || 'Sem categoria').trim() || 'Sem categoria';
      categoriasGasto[cat] = (categoriasGasto[cat] || 0) + parseFloat(d.amount || 0);
    });
    (m.receitas || []).filter(r => (r.status || 'approved') === 'approved').forEach(r => {
      const cat = (r.category || 'Sem categoria').trim() || 'Sem categoria';
      categoriasReceita[cat] = (categoriasReceita[cat] || 0) + parseFloat(r.amount || 0);
    });
  });

  const catsOrdenadas = Object.entries(categoriasGasto).sort((a,b) => b[1]-a[1]);
  const recsOrdenadas = Object.entries(categoriasReceita).sort((a,b) => b[1]-a[1]);
  const totalDespesasAno = catsOrdenadas.reduce((s,[_,v]) => s+v, 0);
  const totalReceitasAno = monthsCalc.reduce((s,m) => s + m.totalReceitas, 0);
  const totalGuardado = monthsCalc.reduce((s,m) => s + m.totalReservas, 0);
  const totalPendencias = monthsCalc.reduce((s,m) => s + m.totalPendencias, 0);
  const taxaEconomia = totalReceitasAno > 0 ? (totalGuardado / totalReceitasAno * 100) : 0;

  const verdes = monthsCalc.filter(m => m.status === 'verde').length;
  const amarelos = monthsCalc.filter(m => m.status === 'amarelo').length;
  const vermelhos = monthsCalc.filter(m => m.status === 'vermelho').length;

  document.getElementById('app').innerHTML = `
    ${renderHeader()}

    <div class="insights-grid">
      ${insightCard('Mês mais apertado', MESES[maisApertado.idx], (maisApertado.saldoFinal < 0 ? '-' : '') + fmt(maisApertado.saldoFinal), 'red', 'ti-mood-sad')}
      ${insightCard('Mês mais folgado', MESES[maisFolgado.idx], fmt(maisFolgado.saldoFinal), 'green', 'ti-mood-smile')}
      ${insightCard('Total guardado', fmt(totalGuardado), `${taxaEconomia.toFixed(1)}% da receita`, 'blue', 'ti-pig-money')}
      ${insightCard('Pendências', fmt(totalPendencias), totalPendencias > 0 ? 'Priorize quitar' : 'Tudo em dia', 'amber', 'ti-clock')}
    </div>

    <div class="two-col">
      <div class="card">
        <h3 class="mb-12"><i class="ti ti-chart-bar"></i> Onde você mais gastou</h3>
        ${catsOrdenadas.length === 0 ? '<p class="text-secondary text-small">Sem despesas categorizadas.</p>' :
          catsOrdenadas.slice(0, 8).map(([cat, val], i) => {
            const pct = totalDespesasAno > 0 ? (val/totalDespesasAno*100) : 0;
            const color = i === 0 ? 'var(--red)' : i === 1 ? 'var(--amber)' : 'var(--text-tertiary)';
            return `
              <div class="rank-item">
                <div class="rank-row">
                  <span style="font-weight: ${i === 0 ? '500' : '400'};">${cat}${i === 0 ? ' 👑' : ''}</span>
                  <span class="text-secondary text-small">${fmtCompact(val)} · ${pct.toFixed(0)}%</span>
                </div>
                <div class="rank-bar"><div class="rank-fill" style="width: ${pct}%; background: ${color};"></div></div>
              </div>
            `;
          }).join('')
        }
      </div>

      <div class="card">
        <h3 class="mb-12"><i class="ti ti-arrow-down-circle"></i> Fontes de receita</h3>
        ${recsOrdenadas.length === 0 ? '<p class="text-secondary text-small">Sem receitas categorizadas.</p>' :
          recsOrdenadas.slice(0, 6).map(([cat, val]) => {
            const pct = totalReceitasAno > 0 ? (val/totalReceitasAno*100) : 0;
            return `
              <div class="rank-item">
                <div class="rank-row">
                  <span>${cat}</span>
                  <span class="text-secondary text-small">${fmtCompact(val)} · ${pct.toFixed(0)}%</span>
                </div>
                <div class="rank-bar"><div class="rank-fill" style="width: ${pct}%; background: var(--green);"></div></div>
              </div>
            `;
          }).join('')
        }
      </div>
    </div>

    <div class="card mb-16">
      <h3 class="mb-12"><i class="ti ti-calendar-stats"></i> Evolução do ano</h3>
      <div class="chart-container">
        <canvas id="evolChart" role="img" aria-label="Evolução mensal de receitas, despesas e saldo"></canvas>
      </div>
    </div>

    <div class="card mb-16">
      <h3 class="mb-12"><i class="ti ti-traffic-lights"></i> Saúde do ano</h3>
      <div class="health-grid">
        <div class="health-box green"><div class="health-num">${verdes}</div><div class="health-label">meses no verde</div></div>
        <div class="health-box amber"><div class="health-num">${amarelos}</div><div class="health-label">no limite</div></div>
        <div class="health-box red"><div class="health-num">${vermelhos}</div><div class="health-label">no vermelho</div></div>
      </div>
    </div>

    ${gerarRecomendacoes(catsOrdenadas, totalDespesasAno, taxaEconomia, vermelhos, totalPendencias)}
  `;

  // Chart
  setTimeout(() => {
    const ctx = document.getElementById('evolChart');
    if (!ctx) return;
    new Chart(ctx, {
      data: {
        labels: MESES_CURTOS,
        datasets: [
          { type: 'bar', label: 'Receitas', data: monthsCalc.map(m => m.totalReceitas), backgroundColor: '#1d9e75', borderRadius: 4 },
          { type: 'bar', label: 'Despesas', data: monthsCalc.map(m => m.totalDespesas), backgroundColor: '#e24b4a', borderRadius: 4 },
          { type: 'line', label: 'Saldo final', data: monthsCalc.map(m => m.saldoFinal), borderColor: '#378add', backgroundColor: 'rgba(55,138,221,0.15)', fill: true, tension: 0.3, borderWidth: 2, pointRadius: 4, pointBackgroundColor: '#378add' }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 12, usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          y: {
            ticks: { callback: v => 'R$' + v.toLocaleString('pt-BR') },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          x: { grid: { display: false } }
        }
      }
    });
  }, 50);
}

function insightCard(label, value, sub, tint, icon) {
  return `
    <div class="insight-card tinted-${tint}">
      <div class="insight-label"><i class="ti ${icon}"></i>${label}</div>
      <div class="insight-value">${value}</div>
      <div class="insight-sub">${sub}</div>
    </div>
  `;
}

// ============ PROJECTION VIEW (5 anos) ============
function renderProjectionView() {
  // Pega ano atual + 5 anos futuros
  const years = [];
  for (let i = 0; i <= 5; i++) years.push(YEAR_CURRENT + i);

  // Calcula totais por ano
  const yearTotals = years.map(year => {
    let receitas = 0, despesas = 0, reservas = 0, pendencias = 0;
    const monthlyData = [];
    for (let m = 0; m < 12; m++) {
      const k = `${year}-${String(m+1).padStart(2,'0')}`;
      const data = state.data[k] || emptyMonth();
      const mr = sum(data.receitas);
      const md = sum(data.despesas);
      const mres = sum(data.reservas);
      const mp = sum(data.pendencias);
      receitas += mr;
      despesas += md;
      reservas += mres;
      pendencias += mp;
      monthlyData.push({ receitas: mr, despesas: md, saldo: mr - md - mres - mp });
    }
    const saldo = receitas - despesas - reservas - pendencias;
    const hasData = receitas > 0 || despesas > 0 || reservas > 0 || pendencias > 0;
    return { year, receitas, despesas, reservas, pendencias, saldo, monthlyData, hasData };
  });

  const totalProjetado = yearTotals.reduce((acc, y) => ({
    receitas: acc.receitas + y.receitas,
    despesas: acc.despesas + y.despesas,
    reservas: acc.reservas + y.reservas,
    saldo: acc.saldo + y.saldo
  }), { receitas: 0, despesas: 0, reservas: 0, saldo: 0 });

  const yearsWithData = getYearsWithData();
  const sourceYearOptions = yearsWithData;

  document.getElementById('app').innerHTML = `
    ${renderHeader()}

    <div class="card mb-16" style="background: var(--bg-info); border-color: var(--text-info);">
      <div class="flex-between" style="margin-bottom: 12px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h3 style="color: var(--text-info); margin-bottom: 4px;"><i class="ti ti-telescope"></i> Planejamento de 5 anos</h3>
          <p style="font-size: 13px; color: var(--text-info); opacity: 0.85; margin: 0;">
            Projete seus próximos 5 anos copiando dados de um ano base. Tudo entra como <strong>pendente</strong>, depois você ajusta.
          </p>
        </div>
        ${sourceYearOptions.length > 0 ? `
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="projection-source" style="width: auto; height: 34px;">
              ${sourceYearOptions.map(y => `<option value="${y}">${y}</option>`).join('')}
            </select>
            <span style="font-size: 12px; color: var(--text-info);">→</span>
            <select id="projection-target" style="width: auto; height: 34px;">
              ${years.filter(y => y > YEAR_CURRENT).map(y => `<option value="${y}">${y}</option>`).join('')}
            </select>
            <button class="primary" onclick="doQuickProjection()"><i class="ti ti-copy"></i>Projetar</button>
          </div>
        ` : '<p style="font-size: 12px; color: var(--text-warning);">Cadastre dados em ao menos um ano primeiro</p>'}
      </div>

      ${sourceYearOptions.length > 0 ? `
        <button class="primary" style="width: 100%;" onclick="projectAll5Years()">
          <i class="ti ti-stack-2"></i>Projetar os próximos 5 anos com base em ${sourceYearOptions[0]}
        </button>
      ` : ''}
    </div>

    <div class="kpi-grid">
      ${kpiCard('Total receitas 5 anos', fmt(totalProjetado.receitas), 'var(--green-dark)', 'ti-trending-up')}
      ${kpiCard('Total despesas 5 anos', fmt(totalProjetado.despesas), 'var(--red-dark)', 'ti-trending-down')}
      ${kpiCard('Total a guardar 5 anos', fmt(totalProjetado.reservas), 'var(--blue-dark)', 'ti-pig-money')}
      ${kpiCard('Patrimônio projetado', (totalProjetado.saldo + totalProjetado.reservas < 0 ? '-' : '') + fmt(totalProjetado.saldo + totalProjetado.reservas), (totalProjetado.saldo + totalProjetado.reservas) >= 0 ? 'var(--green-dark)' : 'var(--red-dark)', 'ti-coin')}
    </div>

    <div class="year-table mb-16">
      <div class="table-header" style="grid-template-columns: 100px repeat(5, 1fr) 80px;">
        <div>Ano</div>
        <div>Receitas</div>
        <div>Despesas</div>
        <div>Reservas</div>
        <div>Pendências</div>
        <div>Saldo final</div>
        <div></div>
      </div>
      ${yearTotals.map(yt => renderYearRow(yt)).join('')}
    </div>

    <div class="card mb-16">
      <h3 class="mb-12"><i class="ti ti-chart-line"></i> Evolução projetada (5 anos)</h3>
      <div class="chart-container" style="height: 320px;">
        <canvas id="projChart" role="img" aria-label="Evolução projetada de receitas, despesas e patrimônio acumulado"></canvas>
      </div>
    </div>

    <div class="card">
      <h3 class="mb-12"><i class="ti ti-target"></i> Marcos de patrimônio</h3>
      ${renderMilestones(yearTotals)}
    </div>
  `;

  // Renderiza chart
  setTimeout(() => {
    const ctx = document.getElementById('projChart');
    if (!ctx) return;

    let patrimonioAcumulado = 0;
    const patrimonioData = yearTotals.map(yt => {
      patrimonioAcumulado += yt.saldo + yt.reservas;
      return patrimonioAcumulado;
    });

    new Chart(ctx, {
      data: {
        labels: years.map(String),
        datasets: [
          { type: 'bar', label: 'Receitas', data: yearTotals.map(y => y.receitas), backgroundColor: '#1d9e75', borderRadius: 4, order: 2 },
          { type: 'bar', label: 'Despesas', data: yearTotals.map(y => y.despesas), backgroundColor: '#e24b4a', borderRadius: 4, order: 2 },
          { type: 'line', label: 'Patrimônio acumulado', data: patrimonioData, borderColor: '#378add', backgroundColor: 'rgba(55,138,221,0.15)', fill: true, tension: 0.3, borderWidth: 3, pointRadius: 5, pointBackgroundColor: '#378add', order: 1 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 12 }, boxWidth: 12, usePointStyle: true } },
          tooltip: {
            callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` }
          }
        },
        scales: {
          y: {
            ticks: { callback: v => 'R$' + v.toLocaleString('pt-BR') },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          x: { grid: { display: false } }
        }
      }
    });
  }, 50);
}

function renderYearRow(yt) {
  const isCurrent = yt.year === YEAR_CURRENT;
  const isFuture = yt.year > YEAR_CURRENT;
  const status = !yt.hasData ? 'neutro' : (yt.saldo > 0 ? 'verde' : yt.saldo < 0 ? 'vermelho' : 'amarelo');

  return `
    <div class="month-row">
      <div class="month-row-main status-${status}" onclick="changeYear(${yt.year}); state.view='main'; render();" style="grid-template-columns: 100px repeat(5, 1fr) 80px;">
        <div class="month-name">
          <div>${yt.year}</div>
          <div class="year">${isCurrent ? 'atual' : isFuture ? 'projeção' : 'histórico'}</div>
        </div>
        <div class="field-static ${yt.receitas > 0 ? 'positive' : ''}" style="color: ${yt.receitas > 0 ? 'var(--green-dark)' : 'var(--text-tertiary)'};">
          ${yt.receitas > 0 ? fmtCompact(yt.receitas) : '—'}
        </div>
        <div class="field-static" style="color: ${yt.despesas > 0 ? 'var(--red-dark)' : 'var(--text-tertiary)'};">
          ${yt.despesas > 0 ? fmtCompact(yt.despesas) : '—'}
        </div>
        <div class="field-static" style="color: ${yt.reservas > 0 ? 'var(--blue-dark)' : 'var(--text-tertiary)'};">
          ${yt.reservas > 0 ? fmtCompact(yt.reservas) : '—'}
        </div>
        <div class="field-static" style="color: ${yt.pendencias > 0 ? 'var(--amber-dark)' : 'var(--text-tertiary)'};">
          ${yt.pendencias > 0 ? fmtCompact(yt.pendencias) : '—'}
        </div>
        <div class="field-static saldo-final ${yt.saldo >= 0 ? 'positive' : 'negative'}">
          ${yt.hasData ? (yt.saldo < 0 ? '-' : '') + fmtCompact(yt.saldo) : '—'}
        </div>
        <div class="expand-chevron">
          <i class="ti ti-arrow-right" style="font-size: 14px;"></i>
        </div>
      </div>
    </div>
  `;
}

function renderMilestones(yearTotals) {
  let patrimonio = 0;
  const milestones = [];
  yearTotals.forEach(yt => {
    patrimonio += yt.saldo + yt.reservas;
    if (yt.hasData) {
      milestones.push({ year: yt.year, patrimonio, anual: yt.saldo + yt.reservas, isFuture: yt.year > YEAR_CURRENT });
    }
  });

  if (milestones.length === 0) {
    return '<p style="font-size: 13px; color: var(--text-secondary);">Cadastre dados para ver a projeção de patrimônio.</p>';
  }

  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px;">
      ${milestones.map(m => `
        <div style="background: ${m.patrimonio >= 0 ? 'var(--bg-success)' : 'var(--bg-danger)'}; padding: 14px; border-radius: var(--radius-md); ${m.isFuture ? 'border: 1px dashed var(--text-info);' : ''}">
          <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">
            ${m.isFuture ? '<i class="ti ti-telescope" style="font-size: 12px;"></i> ' : ''}Final de ${m.year}
          </div>
          <div style="font-size: 18px; font-weight: 500; color: ${m.patrimonio >= 0 ? 'var(--green-dark)' : 'var(--red-dark)'};">
            ${(m.patrimonio < 0 ? '-' : '') + fmtCompact(m.patrimonio)}
          </div>
          <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">
            ${m.anual >= 0 ? '+' : ''}${fmtCompact(m.anual)} no ano
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

window.doQuickProjection = function() {
  const source = parseInt(document.getElementById('projection-source').value);
  const target = parseInt(document.getElementById('projection-target').value);
  projectFromYear(source, target);
};

window.projectAll5Years = function() {
  const yearsWithData = getYearsWithData();
  if (yearsWithData.length === 0) return;

  const sourceYear = yearsWithData[0];
  const targetYears = [];
  for (let i = 1; i <= 5; i++) targetYears.push(YEAR_CURRENT + i);

  // Verifica se algum dos anos alvo já tem dados
  const yearsToOverwrite = targetYears.filter(y => yearHasAnyData(y));

  let msg = `Vou projetar os próximos 5 anos (${targetYears.join(', ')}) copiando os dados de ${sourceYear}.\n\nTudo entrará como PENDENTE (você pode aprovar depois).`;
  if (yearsToOverwrite.length > 0) {
    msg += `\n\n⚠ Atenção: os anos ${yearsToOverwrite.join(', ')} já têm dados que serão SOMADOS aos projetados.`;
  }
  msg += '\n\nContinuar?';

  if (!confirm(msg)) return;

  let totalCopied = 0;
  targetYears.forEach(targetYear => {
    for (let m = 0; m < 12; m++) {
      const sourceKey = `${sourceYear}-${String(m+1).padStart(2,'0')}`;
      const targetKey = `${targetYear}-${String(m+1).padStart(2,'0')}`;
      const sourceMonth = state.data[sourceKey];
      if (!sourceMonth) continue;

      if (!state.data[targetKey]) state.data[targetKey] = emptyMonth();
      const targetMonth = state.data[targetKey];

      ['receitas', 'despesas', 'reservas', 'pendencias'].forEach(type => {
        (sourceMonth[type] || []).forEach(item => {
          if (item.status === 'rejected') return;
          targetMonth[type].push({
            id: uid(),
            description: item.description,
            category: item.category,
            amount: item.amount,
            status: 'pending',
            projected: true,
            projectedFrom: sourceYear
          });
          totalCopied++;
        });
      });
    }
  });

  saveState();
  showToast(`✓ ${totalCopied} itens projetados nos próximos 5 anos`, 'success');
  render();
};

function gerarRecomendacoes(cats, totalDesp, taxaEcon, vermelhos, pendencias) {
  const recs = [];

  if (cats.length > 0 && totalDesp > 0) {
    const [topCat, topVal] = cats[0];
    const pct = (topVal / totalDesp * 100);
    if (pct > 35) recs.push({ title: `${topCat} domina seus gastos (${pct.toFixed(0)}%)`, text: 'Concentração alta numa única categoria é risco. Identifique 2-3 itens dentro dela para cortar.', icon: 'ti-chart-pie', color: 'amber' });
  }

  if (taxaEcon < 10) recs.push({ title: 'Taxa de economia baixa', text: `Você guardou apenas ${taxaEcon.toFixed(1)}% no ano. O ideal é 20%. Comece reservando logo no início do mês — pague-se primeiro.`, icon: 'ti-trending-down', color: 'red' });
  else if (taxaEcon >= 20) recs.push({ title: 'Excelente taxa de economia', text: `Você guardou ${taxaEcon.toFixed(1)}% no ano. Pense em investir esse excedente em renda fixa ou previdência.`, icon: 'ti-trending-up', color: 'green' });

  if (vermelhos >= 3) recs.push({ title: `${vermelhos} meses no vermelho`, text: 'Padrão preocupante. Reveja despesas fixas (assinaturas, planos), renegocie dívidas e considere fonte de renda extra.', icon: 'ti-alert-octagon', color: 'red' });

  if (pendencias > 0) recs.push({ title: 'Pendências acumuladas', text: `Você tem ${fmt(pendencias)} em dívidas. Liste por juros: priorize as de maior taxa (avalanche) ou as menores (bola de neve).`, icon: 'ti-clock-exclamation', color: 'amber' });

  if (recs.length === 0) return '';

  const colorMap = {
    red: { bg: 'var(--bg-danger)', border: 'var(--red)', text: 'var(--text-danger)' },
    amber: { bg: 'var(--bg-warning)', border: 'var(--amber)', text: 'var(--text-warning)' },
    green: { bg: 'var(--bg-success)', border: 'var(--green)', text: 'var(--text-success)' }
  };

  return `
    <div class="card">
      <h3 class="mb-12"><i class="ti ti-target"></i> O que fazer com isso</h3>
      ${recs.map(r => {
        const c = colorMap[r.color];
        return `
          <div class="recommendation" style="background: ${c.bg}; border-left-color: ${c.border}; color: ${c.text};">
            <i class="ti ${r.icon}"></i>
            <div>
              <div class="recommendation-title">${r.title}</div>
              <div class="recommendation-text">${r.text}</div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ============ EXPORT / IMPORT ============
window.exportData = function() {
  const data = JSON.stringify({ data: state.data, reservePct: state.reservePct, year: state.year, exportedAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fincontrol-${state.year}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Dados exportados', 'success');
};

window.importData = function() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (!parsed.data) { showToast('Arquivo inválido', 'error'); return; }
        if (!confirm('Isso vai substituir todos os dados atuais. Continuar?')) return;
        state.data = parsed.data;
        state.reservePct = parsed.reservePct ?? 20;
        if (parsed.year) state.year = parsed.year;
        saveState();
        render();
        showToast('Dados importados com sucesso', 'success');
      } catch (e) {
        showToast('Erro ao ler arquivo', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
};

// ============ UTILS ============
function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ============ INICIALIZAÇÃO ============
loadState();
render();

// Atalho de teclado: Esc fecha modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.modal) closeModal();
  if (e.key === 'Enter' && state.modal && (e.target.id === 'm-desc' || e.target.id === 'm-cat' || e.target.id === 'm-amt')) {
    saveModalItem();
  }
});

// Salva antes de fechar a aba
window.addEventListener('beforeunload', saveState);
