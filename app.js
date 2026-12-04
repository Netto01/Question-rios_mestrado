/**
 * ============================================================================
 * LÓGICA DO CLIENTE (GITHUB PAGES PWA + SUPABASE + FILA OFFLINE)
 * Arquivo: app.js
 * ============================================================================
 */

const STORAGE_KEYS = {
  SESSAO_ATUAL: 'mestrado_sessao_atual_v2',
  FILA_SYNC: 'mestrado_fila_sync_v2',
  MODO_TESTE: 'mestrado_modo_teste_v2'
};

// Lista ordenada de colunas para exportação CSV/Excel (1 linha por participante)
const COLUNAS_EXPORTACAO = [
  'codigo', 'modo_teste', 'situacao', 'etapa_atual', 'data_aplicacao', 'forma_aplicacao', 'ultima_atualizacao',
  'Q1_idade', 'Q1_A1', 'Q1_A1_outro', 'Q1_A2', 'Q1_A3',
  'Q1_A4_problemas_emocionais', 'Q1_A4_saude_fisica', 'Q1_A4_luto', 'Q1_A4_problemas_familiares',
  'Q1_A4_dificuldades_financeiras', 'Q1_A4_busca_espiritual', 'Q1_A4_convite', 'Q1_A4_outro', 'Q1_A4_outro_texto', 'Q1_A4_pnr',
  'Q1_A5', 'Q1_A6', 'Q1_A7',
  'Q1_A8_associacao', 'Q1_A8_outro_grupo_religioso', 'Q1_A8_ubs_cras', 'Q1_A8_esporte_lazer',
  'Q1_A8_nao_participo', 'Q1_A8_outro', 'Q1_A8_outro_texto', 'Q1_A8_pnr',
  'Q1_B1', 'Q1_B1_outro',
  'Q1_B2_familia', 'Q1_B2_amigos', 'Q1_B2_vizinhos', 'Q1_B2_centro_espirita', 'Q1_B2_outra_igreja',
  'Q1_B2_servicos_publicos', 'Q1_B2_ninguem', 'Q1_B2_outro', 'Q1_B2_outro_texto', 'Q1_B2_pnr',
  'Q1_B3_escuta_conselhos', 'Q1_B3_conforto_espiritual', 'Q1_B3_amizades', 'Q1_B3_ajuda_material',
  'Q1_B3_informacoes', 'Q1_B3_encaminhamento', 'Q1_B3_nao_recebo', 'Q1_B3_outro', 'Q1_B3_outro_texto', 'Q1_B3_pnr',
  'Q1_B4', 'Q1_B5', 'Q1_B6', 'Q1_B7', 'Q1_B8',
  'Q1_C_UBS', 'Q1_C_CAPS', 'Q1_C_CRAS', 'Q1_C_Hospital_UPA', 'Q1_C1',
  'Q1_C2_distancia', 'Q1_C2_demora', 'Q1_C2_horario', 'Q1_C2_nao_sabia', 'Q1_C2_vergonha_medo',
  'Q1_C2_nunca_deixei', 'Q1_C2_outro', 'Q1_C2_outro_texto', 'Q1_C2_pnr',
  'Q1_C3',
  'Q1_C4_UBS', 'Q1_C4_CAPS', 'Q1_C4_particular', 'Q1_C4_centro_espirita', 'Q1_C4_outra_igreja',
  'Q1_C4_familia_amigos', 'Q1_C4_outro', 'Q1_C4_outro_texto', 'Q1_C4_pnr',
  'Q1_C5', 'Q1_C6', 'Q1_C7',
  'Q1_C8_mais_psicologos', 'Q1_C8_caps_perto', 'Q1_C8_grupos_convivencia', 'Q1_C8_parceria_religiosas',
  'Q1_C8_esporte_lazer', 'Q1_C8_informacao', 'Q1_C8_outro', 'Q1_C8_outro_texto', 'Q1_C8_pnr', 'Q1_C9_texto',
  'MOS_1', 'MOS_2', 'MOS_3', 'MOS_4', 'MOS_5', 'MOS_6', 'MOS_7', 'MOS_8', 'MOS_9', 'MOS_10',
  'MOS_11', 'MOS_12', 'MOS_13', 'MOS_14', 'MOS_15', 'MOS_16', 'MOS_17', 'MOS_18', 'MOS_19',
  'MOS_material_escore', 'MOS_material_class', 'MOS_afetivo_escore', 'MOS_afetivo_class',
  'MOS_emocional_info_escore', 'MOS_emocional_info_class', 'MOS_interacao_escore', 'MOS_interacao_class', 'MOS_geral_escore',
  'SRQ_1', 'SRQ_2', 'SRQ_3', 'SRQ_4', 'SRQ_5', 'SRQ_6', 'SRQ_7', 'SRQ_8', 'SRQ_9', 'SRQ_10',
  'SRQ_11', 'SRQ_12', 'SRQ_13', 'SRQ_14', 'SRQ_15', 'SRQ_16', 'SRQ_17', 'SRQ_18', 'SRQ_19', 'SRQ_20',
  'SRQ_escore_total', 'SRQ_rastreamento_positivo', 'SRQ_item17_alerta',
  'encaminhamento_tipo', 'encaminhamento_outro', 'observacoes_pesquisador'
];

let supabaseClient = null;

let estadoApp = {
  codigo: null,
  modoTeste: localStorage.getItem(STORAGE_KEYS.MODO_TESTE) === 'SIM',
  dataAplicacao: '',
  formaAplicacao: '',
  respostas: {},
  passoIdx: 0,
  configCalculo: { srq_ponto_corte: '8', mos_regra_faltantes: 'incompleto' },
  dadosPainel: [],
  codigoModalAtual: null
};

// ============================================================================
// INICIALIZAÇÃO, SERVICE WORKER E SUPABASE
// ============================================================================

document.addEventListener('DOMContentLoaded', function () {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  if (window.supabase && window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url.startsWith('http')) {
    supabaseClient = window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.anonKey);
  }

  document.getElementById('tcle-conteudo').innerHTML = window.CONFIG_PESQUISA.tcleHtml;
  document.getElementById('chk-modo-teste').checked = estadoApp.modoTeste;
  atualizarBadgesModoTeste();
  atualizarAvisoFilaOffline();
  sincronizarFilaPendente(false);
});

window.addEventListener('online', function () {
  sincronizarFilaPendente(false);
});

function garantirSupabase() {
  if (!supabaseClient) {
    throw new Error('Configure sua URL e chave do Supabase no arquivo supabase_config.js antes de usar a nuvem.');
  }
  return supabaseClient;
}

function mostrarTela(id) {
  document.querySelectorAll('.tela').forEach(function (el) {
    el.classList.toggle('ativa', el.id === id);
  });
  window.scrollTo(0, 0);
}

function atualizarBadgesModoTeste() {
  const badge = document.getElementById('badge-modo-teste-inicio');
  if (badge) badge.classList.toggle('oculto', !estadoApp.modoTeste);
}

function alternarModoTeste() {
  estadoApp.modoTeste = document.getElementById('chk-modo-teste').checked;
  localStorage.setItem(STORAGE_KEYS.MODO_TESTE, estadoApp.modoTeste ? 'SIM' : 'NAO');
  atualizarBadgesModoTeste();
}

function formatarAgora() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ============================================================================
// TCLE: ACEITE, RECUSA E IMPRESSÃO/PDF
// ============================================================================

function iniciarNovaAplicacao() {
  estadoApp.codigo = null;
  estadoApp.respostas = {};
  estadoApp.passoIdx = 0;
  document.getElementById('chk-leitura-assistida').checked = false;
  mostrarTela('tela-tcle');
}

async function aceitarTcle() {
  const leituraConfirmada = document.getElementById('chk-leitura-assistida').checked;
  if (!leituraConfirmada) {
    alert('Pesquisador: confirme que o TCLE foi lido em voz alta e as dúvidas foram esclarecidas antes de registrar o aceite.');
    return;
  }

  const btn = document.getElementById('btn-aceitar-tcle');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const sb = garantirSupabase();

    const { data, error } = await sb.rpc('registrar_aceite_tcle', {
      p_versao_tcle: window.CONFIG_PESQUISA.versaoTcle,
      p_leitura_assistida: leituraConfirmada,
      p_modo_teste: estadoApp.modoTeste
    });

    if (error) throw error;

    estadoApp.codigo = data.codigo;
    estadoApp.dataAplicacao = formatarAgora();
    estadoApp.respostas = {};
    document.getElementById('codigo-destaque').textContent = data.codigo;
    document.getElementById('input-data-aplicacao').value = estadoApp.dataAplicacao;
    salvarSessaoLocal();
    mostrarTela('tela-codigo');
  } catch (err) {
    alert('Erro ao registrar o aceite: ' + (err.message || err));
  } finally {
    btn.disabled = false;
    btn.textContent = 'O(a) participante aceitou participar';
  }
}

function recusarTcle() {
  estadoApp.codigo = null;
  estadoApp.respostas = {};
  mostrarTela('tela-recusa');
}

function interromperSemSalvar() {
  estadoApp.codigo = null;
  estadoApp.respostas = {};
  mostrarTela('tela-inicio');
}

function copiarCodigoAtual() {
  const codigo = estadoApp.codigo || '';
  if (navigator.clipboard && codigo) {
    navigator.clipboard.writeText(codigo).then(function () {
      const lbl = document.getElementById('label-copiar-codigo');
      lbl.textContent = 'Código copiado!';
      setTimeout(function () { lbl.textContent = 'Copiar código'; }, 2000);
    });
  }
}

function imprimirTcle() {
  const janela = window.open('', '_blank', 'width=800,height=900');
  if (!janela) {
    window.print();
    return;
  }
  janela.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>TCLE – Pesquisa UFT</title><style>body{font-family:Arial,sans-serif;font-size:12pt;line-height:1.5;margin:30px;color:#111}h2{text-align:center}h3{margin-top:16px}</style></head><body>' +
    window.CONFIG_PESQUISA.tcleHtml +
    '<br><br><p>_________________________________________<br>Assinatura ou impressão digital do participante</p><p>_________________________________________<br>Pesquisador responsável</p></body></html>');
  janela.document.close();
  janela.focus();
  janela.print();
}

// ============================================================================
// RETOMAR POR CÓDIGO E INÍCIO DOS QUESTIONÁRIOS
// ============================================================================

function iniciarQuestionarios() {
  estadoApp.dataAplicacao = document.getElementById('input-data-aplicacao').value.trim();
  const formaEl = document.querySelector('input[name="forma_aplicacao"]:checked');
  estadoApp.formaAplicacao = formaEl ? formaEl.value : 'Lido pelo pesquisador';
  estadoApp.passoIdx = 0;

  salvarProgressoAtual('EM_ANDAMENTO', 'Q1');
  mostrarTela('tela-questionario');
  renderizarPassoAtual();
}

async function retomarPorCodigo() {
  const input = document.getElementById('input-codigo-retomar');
  const erroEl = document.getElementById('erro-retomar');
  const codigo = input.value.trim().toUpperCase();
  erroEl.classList.add('oculto');

  if (!codigo) {
    erroEl.textContent = 'Digite um código válido (ex.: P001).';
    erroEl.classList.remove('oculto');
    return;
  }

  const localRaw = localStorage.getItem(STORAGE_KEYS.SESSAO_ATUAL);
  if (localRaw) {
    const local = JSON.parse(localRaw);
    if (local.codigo === codigo) {
      estadoApp.codigo = local.codigo;
      estadoApp.dataAplicacao = local.dataAplicacao || '';
      estadoApp.formaAplicacao = local.formaAplicacao || '';
      estadoApp.respostas = local.respostas || {};
      estadoApp.passoIdx = local.passoIdx || 0;
      mostrarTela('tela-questionario');
      renderizarPassoAtual();
      return;
    }
  }

  try {
    const sb = garantirSupabase();
    const { data, error } = await sb.rpc('verificar_codigo_retomar', { p_codigo: codigo });
    if (error) throw error;
    if (!data.encontrado) {
      erroEl.textContent = data.mensagem;
      erroEl.classList.remove('oculto');
      return;
    }
    estadoApp.codigo = data.codigo;
    estadoApp.dataAplicacao = data.data_aplicacao || '';
    estadoApp.formaAplicacao = data.forma_aplicacao || '';
    estadoApp.respostas = data.respostas || {};
    estadoApp.passoIdx = estimarPassoRetomada(estadoApp.respostas);
    salvarSessaoLocal();
    mostrarTela('tela-questionario');
    renderizarPassoAtual();
  } catch (err) {
    erroEl.textContent = 'Erro ao buscar código: ' + (err.message || err);
    erroEl.classList.remove('oculto');
  }
}

function estimarPassoRetomada(reg) {
  const passos = construirSequenciaPassos();
  for (let i = 0; i < passos.length; i++) {
    const p = passos[i];
    if (p.tipo === 'transicao') continue;
    if (p.tipo === 'mos') {
      if (reg['MOS_' + p.item.num] === undefined) return i;
    } else if (p.tipo === 'srq') {
      if (reg['SRQ_' + p.item.num] === undefined) return i;
    } else if (p.tela && p.tela.perguntas && p.tela.perguntas[0]) {
      const q = p.tela.perguntas[0];
      if (q.tipo === 'unica' || q.tipo === 'numero' || q.tipo === 'texto_longo') {
        if (reg[q.id] === undefined) return i;
      }
    }
  }
  return 0;
}

// ============================================================================
// MOTOR DE RENDERIZAÇÃO DOS QUESTIONÁRIOS (Q1 -> MOS -> SRQ-20)
// ============================================================================

function construirSequenciaPassos() {
  const cfg = window.CONFIG_PESQUISA;
  const passos = [];

  cfg.telas.forEach(function (t) {
    if (t.dependeDe) {
      const valDep = estadoApp.respostas[t.dependeDe.campo];
      if (Number(valDep) !== Number(t.dependeDe.valor)) return;
    }
    passos.push({ tipo: t.tipo === 'transicao' ? 'transicao' : 'q1', etapa: 'Q1', tela: t });
  });

  cfg.mosItens.forEach(function (item, idx) {
    passos.push({ tipo: 'mos', etapa: 'Q2', item: item, idx: idx, total: cfg.mosItens.length });
  });

  cfg.srqItens.forEach(function (item, idx) {
    passos.push({ tipo: 'srq', etapa: 'Q3', item: item, idx: idx, total: cfg.srqItens.length });
  });

  return passos;
}

function renderizarPassoAtual() {
  const passos = construirSequenciaPassos();
  if (estadoApp.passoIdx < 0) estadoApp.passoIdx = 0;
  if (estadoApp.passoIdx >= passos.length) {
    finalizarQuestionarios();
    return;
  }

  const passo = passos[estadoApp.passoIdx];
  atualizarCabecalhoProgresso(passo, passos);

  const corpo = document.getElementById('q-corpo');
  const btnVoltar = document.getElementById('btn-voltar');
  const btnProximo = document.getElementById('btn-proximo');
  const btnPnr = document.getElementById('btn-pnr');

  btnVoltar.disabled = estadoApp.passoIdx === 0;
  btnVoltar.style.opacity = estadoApp.passoIdx === 0 ? '0.5' : '1';
  btnProximo.textContent = (estadoApp.passoIdx === passos.length - 1) ? 'Finalizar' : 'Próximo';

  if (passo.tipo === 'transicao') {
    btnPnr.classList.add('oculto');
    corpo.innerHTML = `
      <span class="pergunta-subtitulo">${passo.tela.tituloBloco}</span>
      <div style="background:#FFFFFF;border:1px solid var(--border);border-radius:18px;padding:22px;font-size:20px;line-height:1.5">
        ${passo.tela.mensagem}
      </div>
    `;
    return;
  }

  if (passo.tipo === 'q1') {
    const q = passo.tela.perguntas[0];
    btnPnr.classList.toggle('oculto', q.permitirPnr === false);
    corpo.innerHTML = renderizarPerguntaQ1(passo.tela, q);
    return;
  }

  if (passo.tipo === 'mos') {
    btnPnr.classList.remove('oculto');
    corpo.innerHTML = renderizarItemMos(passo);
    return;
  }

  if (passo.tipo === 'srq') {
    btnPnr.classList.remove('oculto');
    corpo.innerHTML = renderizarItemSrq(passo);
  }
}

function atualizarCabecalhoProgresso(passo, passos) {
  const etapaNum = passo.etapa === 'Q1' ? 2 : (passo.etapa === 'Q2' ? 3 : 4);
  document.getElementById('q-header-codigo-etapa').textContent = `${estadoApp.codigo} · Etapa ${etapaNum} de 4`;

  ['tcle', 'q1', 'q2', 'q3'].forEach(e => document.getElementById('lbl-' + e).classList.remove('atual'));
  document.getElementById('prog-tcle').style.width = '100%';

  if (passo.etapa === 'Q1') {
    const q1Passos = passos.filter(p => p.etapa === 'Q1');
    const pos = q1Passos.indexOf(passo) + 1;
    document.getElementById('prog-q1').style.width = Math.round((pos / q1Passos.length) * 100) + '%';
    document.getElementById('prog-q2').style.width = '0%';
    document.getElementById('prog-q3').style.width = '0%';
    document.getElementById('lbl-q1').classList.add('atual');
  } else if (passo.etapa === 'Q2') {
    document.getElementById('prog-q1').style.width = '100%';
    document.getElementById('prog-q2').style.width = Math.round(((passo.idx + 1) / passo.total) * 100) + '%';
    document.getElementById('prog-q3').style.width = '0%';
    document.getElementById('lbl-q2').classList.add('atual');
  } else {
    document.getElementById('prog-q1').style.width = '100%';
    document.getElementById('prog-q2').style.width = '100%';
    document.getElementById('prog-q3').style.width = Math.round(((passo.idx + 1) / passo.total) * 100) + '%';
    document.getElementById('lbl-q3').classList.add('atual');
  }
}

function renderizarPerguntaQ1(tela, q) {
  let html = `<span class="pergunta-subtitulo">${tela.tituloBloco}</span>`;
  if (tela.instrucao) {
    html += `<div style="background:var(--surface-alt);padding:14px;border-radius:14px;font-size:16px;line-height:1.45">${tela.instrucao}</div>`;
  }
  html += `<h1 class="pergunta-titulo">${q.texto}</h1>`;

  if (q.tipo === 'numero') {
    const val = estadoApp.respostas[q.id] !== undefined && estadoApp.respostas[q.id] !== 99 ? estadoApp.respostas[q.id] : '';
    html += `
      <div style="display:flex;align-items:center;gap:12px">
        <input id="input-numero-${q.id}" type="number" inputmode="numeric" min="0" max="120" value="${val}" class="input-campo" style="max-width:160px;font-size:24px;font-weight:700;text-align:center" oninput="atualizarNumero('${q.id}', this.value)">
        <span style="font-size:20px;font-weight:700">${q.sufixo || ''}</span>
      </div>
      <div id="aviso-idade" class="aviso-alerta oculto"></div>
    `;
  } else if (q.tipo === 'unica') {
    const atual = estadoApp.respostas[q.id];
    html += `<div class="opcoes-lista" role="radiogroup">`;
    q.opcoes.forEach(function (op) {
      const checked = atual !== undefined && Number(atual) === Number(op.valor) ? 'checked' : '';
      const textoOutro = op.temTexto ? (estadoApp.respostas[op.colunaTexto] || '') : '';
      html += `
        <label class="opcao-card">
          <span style="display:flex;align-items:center;gap:14px">
            <input type="radio" name="rad_${q.id}" value="${op.valor}" ${checked} onchange="selecionarUnica('${q.id}', ${op.valor}, '${op.colunaTexto || ''}')">
            <span>${op.label}</span>
          </span>
        </label>
        ${op.temTexto ? `<input id="txt_${op.colunaTexto}" type="text" class="input-campo ${checked ? '' : 'oculto'}" placeholder="Especifique..." value="${escaparHtml(textoOutro)}" oninput="estadoApp.respostas['${op.colunaTexto}']=this.value">` : ''}
      `;
    });
    html += `</div>`;
  } else if (q.tipo === 'multipla') {
    html += `<span class="badge-tipo">${q.maxMarcacoes ? 'Escolha no máximo ' + q.maxMarcacoes + ' opções' : 'Pode marcar mais de uma'}</span>`;
    html += `<div id="aviso-limite-${q.id}" class="aviso-ambar oculto">Você já escolheu o máximo de ${q.maxMarcacoes} opções. Desmarque uma para escolher outra.</div>`;
    html += `<div class="opcoes-lista">`;
    q.opcoes.forEach(function (op) {
      const checked = Number(estadoApp.respostas[op.coluna]) === 1 ? 'checked' : '';
      const textoOutro = op.temTexto ? (estadoApp.respostas[q.colunaTexto] || '') : '';
      html += `
        <label class="opcao-card">
          <span style="display:flex;align-items:center;gap:14px">
            <input type="checkbox" data-col="${op.coluna}" data-exclusiva="${op.exclusiva ? '1' : '0'}" ${checked} onchange="alternarMultipla('${q.id}', '${op.coluna}', ${Boolean(op.exclusiva)}, ${q.maxMarcacoes || 0}, this)">
            <span>${op.label}</span>
          </span>
        </label>
        ${op.temTexto ? `<input id="txt_${q.colunaTexto}" type="text" class="input-campo ${checked ? '' : 'oculto'}" placeholder="Especifique..." value="${escaparHtml(textoOutro)}" oninput="estadoApp.respostas['${q.colunaTexto}']=this.value">` : ''}
      `;
    });
    html += `</div>`;
  } else if (q.tipo === 'grade') {
    q.linhas.forEach(function (linha) {
      const valAtual = estadoApp.respostas[linha.coluna];
      html += `<div class="grade-card"><div class="grade-card-titulo">${linha.label}</div>`;
      q.opcoes.forEach(function (op) {
        const checked = valAtual !== undefined && Number(valAtual) === Number(op.valor) ? 'checked' : '';
        html += `
          <label class="opcao-card" style="min-height:48px;font-size:16px">
            <span style="display:flex;align-items:center;gap:12px">
              <input type="radio" name="grade_${linha.coluna}" value="${op.valor}" ${checked} onchange="estadoApp.respostas['${linha.coluna}']=${op.valor}">
              <span>${op.label}</span>
            </span>
          </label>
        `;
      });
      html += `</div>`;
    });
  } else if (q.tipo === 'texto_longo') {
    const val = estadoApp.respostas[q.id] && estadoApp.respostas[q.id] !== 99 ? estadoApp.respostas[q.id] : '';
    html += `<textarea class="input-campo" placeholder="${q.placeholder || ''}" oninput="estadoApp.respostas['${q.id}']=this.value">${escaparHtml(val)}</textarea>`;
  }

  return html;
}

function renderizarItemMos(passo) {
  const cfg = window.CONFIG_PESQUISA;
  const col = 'MOS_' + passo.item.num;
  const atual = estadoApp.respostas[col];

  let html = `
    <span class="pergunta-subtitulo">Escala de Apoio Social · Pergunta ${passo.idx + 1} de ${passo.total}</span>
    <div style="display:flex;flex-direction:column;gap:8px">
      <p style="margin:0;font-size:18px;line-height:1.4;color:var(--text-soft)">${cfg.mosPrefixo}</p>
      <h1 class="pergunta-titulo" style="font-size:27px">${passo.item.texto}</h1>
    </div>
    <div class="opcoes-lista" role="radiogroup">
  `;

  cfg.mosOpcoes.forEach(function (op) {
    const checked = atual !== undefined && Number(atual) === Number(op.valor) ? 'checked' : '';
    let dots = '';
    for (let d = 1; d <= 4; d++) {
      dots += `<span class="mos-dot ${d <= op.valor ? 'on' : ''}"></span>`;
    }
    html += `
      <label class="opcao-card" style="min-height:60px;font-weight:700;font-size:19px">
        <span style="display:flex;align-items:center;gap:14px">
          <input type="radio" name="rad_${col}" value="${op.valor}" ${checked} onchange="estadoApp.respostas['${col}']=${op.valor}">
          <span>${op.label}</span>
        </span>
        <span class="mos-dots" aria-hidden="true">${dots}</span>
      </label>
    `;
  });

  html += `</div>`;
  return html;
}

function renderizarItemSrq(passo) {
  const cfg = window.CONFIG_PESQUISA;
  const col = 'SRQ_' + passo.item.num;
  const atual = estadoApp.respostas[col];

  let html = `
    <span class="pergunta-subtitulo">Como você tem se sentido · Pergunta ${passo.idx + 1} de ${passo.total}</span>
    <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;background:var(--surface-alt);font-size:16px;color:var(--text-soft)">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#55605F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><rect x="4" y="5" width="16" height="15" rx="2"></rect><path d="M4 10h16"></path><path d="M9 3v4"></path><path d="M15 3v4"></path></svg>
      Pense nos últimos 30 dias
    </div>
    <h1 class="pergunta-titulo" style="font-size:28px">${passo.item.texto}</h1>
    <div class="srq-grid" role="radiogroup">
  `;

  cfg.srqOpcoes.forEach(function (op) {
    const checked = atual !== undefined && Number(atual) === Number(op.valor) ? 'checked' : '';
    html += `
      <label class="opcao-card srq-card">
        <input type="radio" name="rad_${col}" value="${op.valor}" ${checked} onchange="estadoApp.respostas['${col}']=${op.valor}">
        <span>${op.label}</span>
      </label>
    `;
  });

  html += `</div>`;
  return html;
}

// ============================================================================
// INTERAÇÕES E VALIDAÇÕES
// ============================================================================

function atualizarNumero(campo, valor) {
  estadoApp.respostas[campo] = valor === '' ? '' : Number(valor);
  document.getElementById('aviso-idade').classList.add('oculto');
}

function selecionarUnica(campo, valor, colunaTexto) {
  estadoApp.respostas[campo] = valor;
  document.querySelectorAll('[id^="txt_"]').forEach(function (el) {
    if (colunaTexto && el.id === 'txt_' + colunaTexto) {
      el.classList.remove('oculto');
    } else if (el.id.indexOf(campo) !== -1) {
      el.classList.add('oculto');
    }
  });
}

function alternarMultipla(qId, coluna, exclusiva, maxMarcacoes, checkboxEl) {
  const q = window.CONFIG_PESQUISA.telas.find(t => t.perguntas && t.perguntas[0].id === qId).perguntas[0];
  if (q.colunaPnr) delete estadoApp.respostas[q.colunaPnr];

  const avisoLimite = document.getElementById('aviso-limite-' + qId);
  if (avisoLimite) avisoLimite.classList.add('oculto');

  if (checkboxEl.checked) {
    if (exclusiva) {
      q.opcoes.forEach(op => { if (op.coluna !== coluna) estadoApp.respostas[op.coluna] = 0; });
      document.querySelectorAll('#q-corpo input[type="checkbox"]').forEach(cb => { if (cb.dataset.col !== coluna) cb.checked = false; });
    } else {
      q.opcoes.forEach(op => {
        if (op.exclusiva) {
          estadoApp.respostas[op.coluna] = 0;
          const cbExcl = document.querySelector(`#q-corpo input[data-col="${op.coluna}"]`);
          if (cbExcl) cbExcl.checked = false;
        }
      });

      if (maxMarcacoes > 0) {
        const marcadas = q.opcoes.filter(op => !op.exclusiva && (op.coluna === coluna || Number(estadoApp.respostas[op.coluna]) === 1));
        if (marcadas.length > maxMarcacoes) {
          checkboxEl.checked = false;
          if (avisoLimite) avisoLimite.classList.remove('oculto');
          return;
        }
      }
    }
    estadoApp.respostas[coluna] = 1;
  } else {
    estadoApp.respostas[coluna] = 0;
  }

  q.opcoes.forEach(op => { if (estadoApp.respostas[op.coluna] === undefined) estadoApp.respostas[op.coluna] = 0; });

  if (q.colunaTexto) {
    const temOutro = q.opcoes.some(op => op.temTexto && Number(estadoApp.respostas[op.coluna]) === 1);
    const txtEl = document.getElementById('txt_' + q.colunaTexto);
    if (txtEl) txtEl.classList.toggle('oculto', !temOutro);
  }
}

function avancarPasso() {
  const passos = construirSequenciaPassos();
  const passo = passos[estadoApp.passoIdx];

  if (passo && passo.tipo === 'q1' && passo.tela.perguntas[0].id === 'Q1_idade') {
    const idade = estadoApp.respostas.Q1_idade;
    if (idade !== '' && idade !== undefined && Number(idade) !== 99 && Number(idade) < 18) {
      const aviso = document.getElementById('aviso-idade');
      aviso.textContent = passo.tela.perguntas[0].mensagemMenor18;
      aviso.classList.remove('oculto');
      return;
    }
  }

  estadoApp.passoIdx++;
  const proxPassos = construirSequenciaPassos();
  if (estadoApp.passoIdx >= proxPassos.length) {
    finalizarQuestionarios();
  } else {
    salvarProgressoAtual('EM_ANDAMENTO', proxPassos[estadoApp.passoIdx].etapa);
    renderizarPassoAtual();
  }
}

function voltarPasso() {
  if (estadoApp.passoIdx > 0) {
    estadoApp.passoIdx--;
    renderizarPassoAtual();
  }
}

function marcarPrefiroNaoResponder() {
  const passos = construirSequenciaPassos();
  const passo = passos[estadoApp.passoIdx];
  const pnr = window.CONFIG_PESQUISA.codigoPreferirNaoResponder;

  if (passo.tipo === 'mos') {
    estadoApp.respostas['MOS_' + passo.item.num] = pnr;
  } else if (passo.tipo === 'srq') {
    estadoApp.respostas['SRQ_' + passo.item.num] = pnr;
  } else if (passo.tipo === 'q1') {
    const q = passo.tela.perguntas[0];
    if (q.tipo === 'multipla') {
      q.opcoes.forEach(op => { estadoApp.respostas[op.coluna] = ''; });
      if (q.colunaPnr) estadoApp.respostas[q.colunaPnr] = pnr;
    } else if (q.tipo === 'grade') {
      q.linhas.forEach(l => { estadoApp.respostas[l.coluna] = pnr; });
    } else {
      estadoApp.respostas[q.id] = pnr;
    }
  }
  avancarPasso();
}

function finalizarQuestionarios() {
  salvarProgressoAtual('CONCLUIDO', 'FINAL');
  document.getElementById('final-codigo').textContent = estadoApp.codigo;
  mostrarTela('tela-final');
}

function interromperAplicacao() {
  salvarProgressoAtual('INTERROMPIDO', 'INTERROMPIDO');
  document.getElementById('final-codigo').textContent = estadoApp.codigo;
  mostrarTela('tela-final');
}

function encerrarSessaoParticipante() {
  if (Number(estadoApp.respostas.SRQ_17) === 1) {
    document.getElementById('modal-alerta-17').classList.add('aberto');
    return;
  }
  limparSessaoLocalEVoltar();
}

function confirmarSaidaPosAlerta17() {
  fecharModal('modal-alerta-17');
  limparSessaoLocalEVoltar();
}

function limparSessaoLocalEVoltar() {
  localStorage.removeItem(STORAGE_KEYS.SESSAO_ATUAL);
  estadoApp.codigo = null;
  estadoApp.respostas = {};
  estadoApp.passoIdx = 0;
  mostrarTela('tela-inicio');
}

// ============================================================================
// PERSISTÊNCIA LOCAL + FILA DE SINCRONIZAÇÃO OFFLINE
// ============================================================================

function salvarSessaoLocal() {
  localStorage.setItem(STORAGE_KEYS.SESSAO_ATUAL, JSON.stringify({
    codigo: estadoApp.codigo,
    dataAplicacao: estadoApp.dataAplicacao,
    formaAplicacao: estadoApp.formaAplicacao,
    respostas: estadoApp.respostas,
    passoIdx: estadoApp.passoIdx
  }));
}

async function salvarProgressoAtual(situacao, etapaAtual) {
  if (!estadoApp.codigo) return;
  salvarSessaoLocal();

  const escores = window.PESQUISA_SCORING.calcularEscores(estadoApp.respostas, estadoApp.configCalculo);
  const payload = {
    p_codigo: estadoApp.codigo,
    p_situacao: situacao,
    p_etapa_atual: etapaAtual,
    p_data_aplicacao: estadoApp.dataAplicacao,
    p_forma_aplicacao: estadoApp.formaAplicacao,
    p_respostas: estadoApp.respostas,
    p_escores: escores
  };

  atualizarPillSync(navigator.onLine ? 'Salvando...' : 'Salvo no aparelho (offline)', !navigator.onLine);

  if (!navigator.onLine || !supabaseClient) {
    enfileirarSync(payload);
    return;
  }

  try {
    const { error } = await supabaseClient.rpc('salvar_progresso_participante', payload);
    if (error) throw error;
    atualizarPillSync('Salvo na nuvem', false);
  } catch (err) {
    enfileirarSync(payload);
    atualizarPillSync('Salvo no aparelho (aguardando rede)', true);
  }
}

function atualizarPillSync(texto, offline) {
  const pill = document.getElementById('q-sync-pill');
  if (!pill) return;
  pill.textContent = texto;
  pill.classList.toggle('offline', Boolean(offline));
}

function enfileirarSync(payload) {
  const fila = JSON.parse(localStorage.getItem(STORAGE_KEYS.FILA_SYNC) || '[]');
  const idx = fila.findIndex(item => item.p_codigo === payload.p_codigo);
  if (idx >= 0) fila[idx] = payload;
  else fila.push(payload);
  localStorage.setItem(STORAGE_KEYS.FILA_SYNC, JSON.stringify(fila));
  atualizarAvisoFilaOffline();
}

function atualizarAvisoFilaOffline() {
  const fila = JSON.parse(localStorage.getItem(STORAGE_KEYS.FILA_SYNC) || '[]');
  const aviso = document.getElementById('aviso-fila-offline');
  if (aviso) aviso.classList.toggle('oculto', fila.length === 0);
}

async function sincronizarFilaPendente(mostrarAlerta) {
  const fila = JSON.parse(localStorage.getItem(STORAGE_KEYS.FILA_SYNC) || '[]');
  if (fila.length === 0 || !navigator.onLine || !supabaseClient) return;

  try {
    while (fila.length > 0) {
      const item = fila[0];
      const { error } = await supabaseClient.rpc('salvar_progresso_participante', item);
      if (error) throw error;
      fila.shift();
      localStorage.setItem(STORAGE_KEYS.FILA_SYNC, JSON.stringify(fila));
    }
    atualizarAvisoFilaOffline();
    if (mostrarAlerta) alert('Todas as respostas pendentes foram sincronizadas!');
  } catch (err) {
    if (mostrarAlerta) alert('Ainda sem conexão estável para sincronizar.');
  }
}

// ============================================================================
// PAINEL DO PESQUISADOR (SUPABASE AUTH + RLS)
// ============================================================================

async function abrirLoginPainel() {
  document.getElementById('erro-login-painel').classList.add('oculto');
  try {
    const sb = garantirSupabase();
    const { data } = await sb.auth.getSession();
    if (data && data.session) {
      await carregarDadosPainel();
      mostrarTela('tela-painel');
      return;
    }
  } catch (e) {}
  mostrarTela('tela-painel-login');
}

async function submeterLoginPainel() {
  const email = document.getElementById('input-email-painel').value.trim();
  const senha = document.getElementById('input-senha-painel').value;
  const erroEl = document.getElementById('erro-login-painel');
  erroEl.classList.add('oculto');

  try {
    const sb = garantirSupabase();
    const { error } = await sb.auth.signInWithPassword({ email: email, password: senha });
    if (error) throw error;
    await carregarDadosPainel();
    mostrarTela('tela-painel');
  } catch (err) {
    erroEl.textContent = err.message || 'E-mail ou senha incorretos.';
    erroEl.classList.remove('oculto');
  }
}

async function carregarDadosPainel() {
  const sb = garantirSupabase();
  const [{ data: parts, error: errP }, { data: cfgs, error: errC }] = await Promise.all([
    sb.from('participantes').select('*').order('codigo', { ascending: true }),
    sb.from('configuracoes').select('*')
  ]);

  if (errP) throw errP;
  if (errC) throw errC;

  const cfgMap = {};
  (cfgs || []).forEach(c => { cfgMap[c.chave] = c.valor; });
  estadoApp.configCalculo = {
    srq_ponto_corte: cfgMap.srq_ponto_corte || '8',
    mos_regra_faltantes: cfgMap.mos_regra_faltantes || 'incompleto'
  };
  document.getElementById('cfg-srq-corte').value = estadoApp.configCalculo.srq_ponto_corte;
  document.getElementById('cfg-mos-regra').value = estadoApp.configCalculo.mos_regra_faltantes;

  estadoApp.dadosPainel = parts || [];
  renderizarPainel(estadoApp.dadosPainel);
}

function renderizarPainel(lista) {
  const reais = lista.filter(p => !p.modo_teste && p.situacao !== 'PRE_CADASTRADO');
  document.getElementById('kpi-total').innerHTML = `${reais.length} <span style="font-size:16px;color:#55605F">de 15</span>`;
  document.getElementById('kpi-concluidos').textContent = reais.filter(p => p.situacao === 'CONCLUIDO').length;
  document.getElementById('kpi-andamento').textContent = reais.filter(p => p.situacao === 'EM_ANDAMENTO' || p.situacao === 'TCLE_ACEITO').length;
  document.getElementById('kpi-interrompidos').textContent = reais.filter(p => p.situacao === 'INTERROMPIDO' || p.situacao === 'RETIRADO').length;

  const pendentes17 = lista.filter(p => p.escores && p.escores.SRQ_item17_alerta === 'Sim' && !p.encaminhamento_tipo);
  const banner17 = document.getElementById('banner-alerta-item17');
  if (pendentes17.length > 0) {
    banner17.innerHTML = `<strong>Atenção:</strong> ${pendentes17.map(p => p.codigo).join(', ')} com resposta "Sim" no item 17 do SRQ-20 e encaminhamento pendente.`;
    banner17.classList.remove('oculto');
  } else {
    banner17.classList.add('oculto');
  }

  document.getElementById('tbody-participantes').innerHTML = lista.map(function (p) {
    const esc = p.escores || {};
    const tagTeste = p.modo_teste ? ' <span class="pill-status pill-warn">TESTE</span>' : '';
    const srqTexto = esc.SRQ_escore_total !== '' && esc.SRQ_escore_total !== undefined
      ? `${esc.SRQ_escore_total} · ${esc.SRQ_rastreamento_positivo === 'Sim' ? 'positivo' : 'negativo'}` : '—';
    const item17Html = esc.SRQ_item17_alerta === 'Sim'
      ? '<span class="pill-status pill-danger">Sim · atenção</span>'
      : (esc.SRQ_item17_alerta === 'Não' ? 'Não' : '—');
    return `
      <tr>
        <td><strong>${p.codigo}</strong>${tagTeste}</td>
        <td>${p.data_aplicacao || '—'}</td>
        <td>${p.forma_aplicacao || '—'}</td>
        <td><span class="pill-status pill-muted">${p.situacao}</span></td>
        <td>${esc.MOS_geral_escore !== '' && esc.MOS_geral_escore !== undefined ? esc.MOS_geral_escore : '—'}</td>
        <td>${srqTexto}</td>
        <td>${item17Html}</td>
        <td>${p.encaminhamento_tipo || '—'}</td>
        <td><button type="button" class="btn btn-sm" onclick="abrirModalDetalhes('${p.codigo}')">Detalhes</button></td>
      </tr>
    `;
  }).join('');
}

function mudarAbaPainel(aba, btn) {
  document.querySelectorAll('.painel-nav-link').forEach(el => el.classList.remove('ativo'));
  if (btn) btn.classList.add('ativo');
  ['participantes', 'codigos', 'retiradas', 'configuracoes'].forEach(nome => {
    document.getElementById('painel-aba-' + nome).classList.toggle('oculto', nome !== aba);
  });
}

async function sairDoPainel() {
  if (supabaseClient) await supabaseClient.auth.signOut();
  mostrarTela('tela-inicio');
}

function abrirModalDetalhes(codigo) {
  const p = estadoApp.dadosPainel.find(x => x.codigo === codigo);
  if (!p) return;
  const esc = p.escores || {};
  const resp = p.respostas || {};
  estadoApp.codigoModalAtual = codigo;

  document.getElementById('modal-detalhes-titulo').textContent = `Participante ${codigo}`;
  document.getElementById('modal-detalhes-escores').innerHTML = `
    <strong>MOS – Apoio Material:</strong> ${esc.MOS_material_escore ?? '—'} (${esc.MOS_material_class || '—'})<br>
    <strong>MOS – Apoio Afetivo:</strong> ${esc.MOS_afetivo_escore ?? '—'} (${esc.MOS_afetivo_class || '—'})<br>
    <strong>MOS – Emocional/Informacional:</strong> ${esc.MOS_emocional_info_escore ?? '—'} (${esc.MOS_emocional_info_class || '—'})<br>
    <strong>MOS – Interação Social Positiva:</strong> ${esc.MOS_interacao_escore ?? '—'} (${esc.MOS_interacao_class || '—'})<br>
    <strong>MOS – Escore Geral (0–100):</strong> ${esc.MOS_geral_escore ?? '—'}<br><br>
    <strong>SRQ-20 Total:</strong> ${esc.SRQ_escore_total ?? '—'} | <strong>Rastreamento positivo:</strong> ${esc.SRQ_rastreamento_positivo || '—'} | <strong>Item 17:</strong> ${esc.SRQ_item17_alerta || '—'}
  `;

  document.getElementById('modal-enc-tipo').value = p.encaminhamento_tipo || '';
  document.getElementById('modal-enc-outro').value = p.encaminhamento_outro || '';
  document.getElementById('wrap-enc-outro').classList.toggle('oculto', p.encaminhamento_tipo !== 'Outro');
  document.getElementById('modal-obs').value = p.observacoes_pesquisador || '';

  // Preenche as 3 abas de respostas completas
  document.getElementById('modal-tab-q1').innerHTML = renderizarRespostasQ1Modal(resp);
  document.getElementById('modal-tab-q2').innerHTML = renderizarRespostasMosModal(resp);
  document.getElementById('modal-tab-q3').innerHTML = renderizarRespostasSrqModal(resp);

  mudarAbaModalDetalhes('resumo', document.querySelector('.modal-tab-btn[data-tab="resumo"]'));
  document.getElementById('modal-detalhes').classList.add('aberto');
}

function mudarAbaModalDetalhes(tab, btn) {
  document.querySelectorAll('.modal-tab-pane').forEach(el => el.classList.add('oculto'));
  document.getElementById('modal-tab-' + tab).classList.remove('oculto');
  document.querySelectorAll('.modal-tab-btn').forEach(b => {
    const ativo = b.dataset.tab === tab;
    b.style.background = ativo ? 'var(--primary)' : 'var(--surface)';
    b.style.color = ativo ? '#FFFFFF' : 'var(--text)';
    b.style.borderColor = ativo ? 'var(--primary)' : 'var(--border-strong)';
  });
}

function formatarValorResposta(val, opcoes) {
  if (val === undefined || val === null || val === '') return '<span style="color:#55605F">Sem resposta</span>';
  if (Number(val) === 99) return '<span style="color:#6B4510">Prefiro não responder (99)</span>';
  if (opcoes) {
    const op = opcoes.find(o => Number(o.valor) === Number(val));
    if (op) return `${escaparHtml(op.label)} (${val})`;
  }
  return escaparHtml(String(val));
}

function renderizarRespostasQ1Modal(resp) {
  const blocos = [];
  window.CONFIG_PESQUISA.telas.forEach(function (t) {
    if (!t.perguntas) return;
    t.perguntas.forEach(function (q) {
      let valorHtml = '';
      if (q.tipo === 'multipla') {
        if (Number(resp[q.colunaPnr]) === 99) {
          valorHtml = '<span style="color:#6B4510">Prefiro não responder (99)</span>';
        } else {
          const marcadas = q.opcoes
            .filter(op => Number(resp[op.coluna]) === 1)
            .map(op => op.temTexto && resp[q.colunaTexto] ? `${op.label}: ${escaparHtml(resp[q.colunaTexto])}` : op.label);
          valorHtml = marcadas.length > 0 ? marcadas.join('; ') : '<span style="color:#55605F">Sem resposta</span>';
        }
      } else if (q.tipo === 'grade') {
        valorHtml = q.linhas.map(l => `<div><strong>${l.label}:</strong> ${formatarValorResposta(resp[l.coluna], q.opcoes)}</div>`).join('');
      } else if (q.tipo === 'unica') {
        valorHtml = formatarValorResposta(resp[q.id], q.opcoes);
        const opOutro = q.opcoes && q.opcoes.find(o => o.temTexto && Number(resp[q.id]) === Number(o.valor));
        if (opOutro && resp[opOutro.colunaTexto]) {
          valorHtml += ` — <em>${escaparHtml(resp[opOutro.colunaTexto])}</em>`;
        }
      } else {
        valorHtml = formatarValorResposta(resp[q.id], null);
      }

      blocos.push(`
        <div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border)">
          <div style="font-weight:700;margin-bottom:4px">${q.texto}</div>
          <div>${valorHtml}</div>
        </div>
      `);
    });
  });
  return blocos.join('');
}

function renderizarRespostasMosModal(resp) {
  const cfg = window.CONFIG_PESQUISA;
  return cfg.mosItens.map(function (item) {
    const val = resp['MOS_' + item.num];
    return `
      <div style="display:flex;justify-content:space-between;gap:12px;padding:8px 12px;border-radius:10px;background:var(--bg);border:1px solid var(--border)">
        <span><strong>${item.num}.</strong> ${item.texto}</span>
        <span style="flex-shrink:0;font-weight:700">${formatarValorResposta(val, cfg.mosOpcoes)}</span>
      </div>
    `;
  }).join('');
}

function renderizarRespostasSrqModal(resp) {
  const cfg = window.CONFIG_PESQUISA;
  return cfg.srqItens.map(function (item) {
    const val = resp['SRQ_' + item.num];
    const ehAlerta17 = item.num === 17 && Number(val) === 1;
    const bg = ehAlerta17 ? 'var(--danger-tint)' : 'var(--bg)';
    const border = ehAlerta17 ? 'var(--danger-border)' : 'var(--border)';
    return `
      <div style="display:flex;justify-content:space-between;gap:12px;padding:8px 12px;border-radius:10px;background:${bg};border:1px solid ${border}">
        <span><strong>${item.num}.</strong> ${item.texto}</span>
        <span style="flex-shrink:0;font-weight:700">${formatarValorResposta(val, cfg.srqOpcoes)}</span>
      </div>
    `;
  }).join('');
}

function fecharModal(id) {
  document.getElementById(id).classList.remove('aberto');
}

async function salvarDetalhesModal() {
  const sb = garantirSupabase();
  const { error } = await sb.from('participantes').update({
    encaminhamento_tipo: document.getElementById('modal-enc-tipo').value,
    encaminhamento_outro: document.getElementById('modal-enc-outro').value,
    observacoes_pesquisador: document.getElementById('modal-obs').value
  }).eq('codigo', estadoApp.codigoModalAtual);

  if (error) return alert('Erro ao salvar: ' + error.message);
  fecharModal('modal-detalhes');
  await carregarDadosPainel();
}

async function gerarCodigosPainel() {
  const sb = garantirSupabase();
  const qtd = Math.min(Math.max(parseInt(document.getElementById('input-qtd-codigos').value, 10) || 1, 1), 30);
  const criados = [];

  for (let i = 0; i < qtd; i++) {
    const { data: cod, error: errCod } = await sb.rpc('gerar_proximo_codigo');
    if (errCod) return alert('Erro ao gerar código: ' + errCod.message);
    const { error: errIns } = await sb.from('participantes').insert({
      codigo: cod,
      modo_teste: estadoApp.modoTeste,
      situacao: 'PRE_CADASTRADO',
      etapa_atual: 'TCLE'
    });
    if (errIns) return alert('Erro ao salvar código: ' + errIns.message);
    criados.push(cod);
  }

  const box = document.getElementById('resultado-codigos-gerados');
  box.textContent = 'Códigos gerados: ' + criados.join(', ');
  box.classList.remove('oculto');
  await carregarDadosPainel();
}

async function confirmarRetiradaConsentimento() {
  const codigo = document.getElementById('input-codigo-retirar').value.trim().toUpperCase();
  if (!codigo) return alert('Informe o código.');
  if (!confirm(`Tem certeza que deseja EXCLUIR permanentemente todas as respostas de ${codigo}?`)) return;

  const sb = garantirSupabase();
  const alvo = estadoApp.dadosPainel.find(p => p.codigo === codigo);
  if (!alvo) return alert('Código não encontrado.');

  const { error: errUpd } = await sb.from('participantes').update({
    situacao: 'RETIRADO',
    etapa_atual: 'RETIRADO',
    data_aplicacao: null,
    forma_aplicacao: null,
    respostas: {},
    escores: {},
    encaminhamento_tipo: null,
    encaminhamento_outro: null,
    observacoes_pesquisador: null,
    ultima_atualizacao: new Date().toISOString()
  }).eq('codigo', codigo);
  if (errUpd) return alert(errUpd.message);

  const { error: errRet } = await sb.from('retiradas').insert({
    codigo: codigo,
    modo_teste: alvo.modo_teste
  });
  if (errRet) return alert(errRet.message);

  const box = document.getElementById('resultado-retirada');
  box.textContent = `Respostas de ${codigo} excluídas e retirada registrada.`;
  box.classList.remove('oculto');
  await carregarDadosPainel();
}

async function salvarConfiguracoesPainel() {
  const sb = garantirSupabase();
  const novoCorte = document.getElementById('cfg-srq-corte').value;
  const novaRegra = document.getElementById('cfg-mos-regra').value;

  await sb.from('configuracoes').upsert([
    { chave: 'srq_ponto_corte', valor: String(novoCorte) },
    { chave: 'mos_regra_faltantes', valor: String(novaRegra) }
  ]);

  const novaCfg = { srq_ponto_corte: novoCorte, mos_regra_faltantes: novaRegra };
  for (const p of estadoApp.dadosPainel) {
    if (p.situacao !== 'RETIRADO' && p.situacao !== 'PRE_CADASTRADO') {
      const escores = window.PESQUISA_SCORING.calcularEscores(p.respostas || {}, novaCfg);
      await sb.from('participantes').update({ escores: escores }).eq('codigo', p.codigo);
    }
  }

  alert('Configurações salvas e escores recalculados!');
  await carregarDadosPainel();
}

// ============================================================================
// EXPORTAÇÕES (CSV UTF-8 COM BOM, EXCEL .XLS, TCLE E CODEBOOK)
// ============================================================================

function montarMatrizParticipantesReais() {
  const reais = estadoApp.dadosPainel.filter(p => !p.modo_teste && p.situacao !== 'PRE_CADASTRADO');
  const matriz = [COLUNAS_EXPORTACAO];

  reais.forEach(function (p) {
    const resp = p.respostas || {};
    const esc = p.escores || {};
    const linha = COLUNAS_EXPORTACAO.map(function (col) {
      if (col === 'modo_teste') return p.modo_teste ? 'SIM' : 'NAO';
      if (col in p && col !== 'respostas' && col !== 'escores') return p[col] ?? '';
      if (col in esc) return esc[col] ?? '';
      if (col in resp) return resp[col] ?? '';
      return '';
    });
    matriz.push(linha);
  });

  return matriz;
}

function exportarRespostasCsv() {
  baixarCsvUtf8Bom('respostas_pesquisa_caminho_da_luz.csv', montarMatrizParticipantesReais());
}

function exportarQuestionariosSeparadosCsv() {
  const reais = estadoApp.dadosPainel.filter(p => !p.modo_teste && p.situacao !== 'PRE_CADASTRADO');
  if (reais.length === 0) return alert('Ainda não há participantes reais para exportar.');

  const colsBase = ['codigo', 'data_aplicacao', 'forma_aplicacao', 'situacao'];
  const colsQ1 = colsBase.concat(COLUNAS_EXPORTACAO.filter(c => c.startsWith('Q1_')));
  const colsQ2 = colsBase.concat(COLUNAS_EXPORTACAO.filter(c => c.startsWith('MOS_')));
  const colsQ3 = colsBase.concat(COLUNAS_EXPORTACAO.filter(c => c.startsWith('SRQ_')));

  const montarPorColunas = function (listaCols) {
    const matriz = [listaCols];
    reais.forEach(function (p) {
      const resp = p.respostas || {};
      const esc = p.escores || {};
      matriz.push(listaCols.map(c => (c in p && c !== 'respostas' && c !== 'escores') ? (p[c] ?? '') : (c in esc ? (esc[c] ?? '') : (resp[c] ?? ''))));
    });
    return matriz;
  };

  baixarCsvUtf8Bom('Q1_caracterizacao.csv', montarPorColunas(colsQ1));
  setTimeout(() => baixarCsvUtf8Bom('Q2_MOS_apoio_social.csv', montarPorColunas(colsQ2)), 250);
  setTimeout(() => baixarCsvUtf8Bom('Q3_SRQ20_saude_mental.csv', montarPorColunas(colsQ3)), 500);
}

function obterListaPerguntasERespostasParticipante(p) {
  const resp = p.respostas || {};
  const itens = { q1: [], q2: [], q3: [] };
  const textoLimpo = html => html.replace(/<[^>]+>/g, '');

  window.CONFIG_PESQUISA.telas.forEach(function (t) {
    if (!t.perguntas) return;
    t.perguntas.forEach(function (q) {
      let rTexto = '';
      if (q.tipo === 'multipla') {
        if (Number(resp[q.colunaPnr]) === 99) rTexto = 'Prefiro não responder (99)';
        else {
          const marc = q.opcoes.filter(op => Number(resp[op.coluna]) === 1)
            .map(op => op.temTexto && resp[q.colunaTexto] ? `${op.label}: ${resp[q.colunaTexto]}` : op.label);
          rTexto = marc.length ? marc.join('; ') : 'Sem resposta';
        }
      } else if (q.tipo === 'grade') {
        rTexto = q.linhas.map(l => `${l.label}: ${textoLimpo(formatarValorResposta(resp[l.coluna], q.opcoes))}`).join(' | ');
      } else if (q.tipo === 'unica') {
        rTexto = textoLimpo(formatarValorResposta(resp[q.id], q.opcoes));
        const opOutro = q.opcoes && q.opcoes.find(o => o.temTexto && Number(resp[q.id]) === Number(o.valor));
        if (opOutro && resp[opOutro.colunaTexto]) rTexto += ` — ${resp[opOutro.colunaTexto]}`;
      } else {
        rTexto = textoLimpo(formatarValorResposta(resp[q.id], null));
      }
      itens.q1.push({ pergunta: q.texto, resposta: rTexto });
    });
  });

  window.CONFIG_PESQUISA.mosItens.forEach(function (i) {
    itens.q2.push({
      pergunta: `${i.num}. ${i.texto}`,
      resposta: textoLimpo(formatarValorResposta(resp['MOS_' + i.num], window.CONFIG_PESQUISA.mosOpcoes))
    });
  });

  window.CONFIG_PESQUISA.srqItens.forEach(function (i) {
    itens.q3.push({
      pergunta: `${i.num}. ${i.texto}`,
      resposta: textoLimpo(formatarValorResposta(resp['SRQ_' + i.num], window.CONFIG_PESQUISA.srqOpcoes))
    });
  });

  return itens;
}

function baixarFichaParticipanteTxt(codigo) {
  const p = estadoApp.dadosPainel.find(x => x.codigo === codigo);
  if (!p) return;
  const esc = p.escores || {};
  const itens = obterListaPerguntasERespostasParticipante(p);

  const linhas = [
    `FICHA INDIVIDUAL DO PARTICIPANTE: ${p.codigo}`,
    `Data: ${p.data_aplicacao || '—'} | Forma: ${p.forma_aplicacao || '—'} | Situação: ${p.situacao}`,
    `Encaminhamento: ${p.encaminhamento_tipo || '—'} ${p.encaminhamento_outro || ''}`,
    `Observações: ${p.observacoes_pesquisador || '—'}`,
    '',
    '=== ESCORES ===',
    `MOS Material: ${esc.MOS_material_escore ?? '—'} (${esc.MOS_material_class || '—'})`,
    `MOS Afetivo: ${esc.MOS_afetivo_escore ?? '—'} (${esc.MOS_afetivo_class || '—'})`,
    `MOS Emocional/Info: ${esc.MOS_emocional_info_escore ?? '—'} (${esc.MOS_emocional_info_class || '—'})`,
    `MOS Interação: ${esc.MOS_interacao_escore ?? '—'} (${esc.MOS_interacao_class || '—'})`,
    `MOS Geral (0-100): ${esc.MOS_geral_escore ?? '—'}`,
    `SRQ-20 Total: ${esc.SRQ_escore_total ?? '—'} | Positivo: ${esc.SRQ_rastreamento_positivo || '—'} | Item 17: ${esc.SRQ_item17_alerta || '—'}`,
    '',
    '=== QUESTIONÁRIO 1 – CARACTERIZAÇÃO ===',
    ...itens.q1.map(x => `- ${x.pergunta}\n  Resposta: ${x.resposta}`),
    '',
    '=== QUESTIONÁRIO 2 – MOS-SSS ===',
    ...itens.q2.map(x => `- ${x.pergunta}\n  Resposta: ${x.resposta}`),
    '',
    '=== QUESTIONÁRIO 3 – SRQ-20 ===',
    ...itens.q3.map(x => `- ${x.pergunta}\n  Resposta: ${x.resposta}`)
  ];

  baixarArquivo('\uFEFF' + linhas.join('\r\n'), `${p.codigo}_ficha_respostas.txt`, 'text/plain;charset=utf-8');
}

function baixarFichaParticipanteHtml(codigo) {
  const p = estadoApp.dadosPainel.find(x => x.codigo === codigo);
  if (!p) return;
  const esc = p.escores || {};
  const itens = obterListaPerguntasERespostasParticipante(p);

  const renderSecao = (titulo, arr) => `<h2>${titulo}</h2>` + arr.map(x =>
    `<div class="item"><div class="p">${escaparHtml(x.pergunta)}</div><div class="r">${escaparHtml(x.resposta)}</div></div>`
  ).join('');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha ${escaparHtml(p.codigo)}</title>
  <style>body{font-family:Arial,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#1F2A2E;line-height:1.45}
  h1{margin-bottom:4px}h2{color:#1F5F5B;border-bottom:2px solid #E4EFEC;padding-bottom:4px;margin-top:24px}
  .meta,.escores{background:#F7F5F0;padding:12px 16px;border-radius:10px;margin:12px 0}
  .item{padding:8px 12px;border:1px solid #E3DED2;border-radius:8px;margin-bottom:8px}
  .p{font-weight:bold;margin-bottom:4px}.r{color:#164744}</style></head><body>
  <h1>Ficha Individual – Participante ${escaparHtml(p.codigo)}</h1>
  <div class="meta"><strong>Data:</strong> ${escaparHtml(p.data_aplicacao || '—')} | <strong>Forma:</strong> ${escaparHtml(p.forma_aplicacao || '—')} | <strong>Situação:</strong> ${escaparHtml(p.situacao)}<br>
  <strong>Encaminhamento:</strong> ${escaparHtml(p.encaminhamento_tipo || '—')} ${escaparHtml(p.encaminhamento_outro || '')}<br>
  <strong>Observações:</strong> ${escaparHtml(p.observacoes_pesquisador || '—')}</div>
  <div class="escores"><strong>MOS Geral:</strong> ${esc.MOS_geral_escore ?? '—'} | <strong>Material:</strong> ${esc.MOS_material_escore ?? '—'} (${esc.MOS_material_class || '—'}) | <strong>Afetivo:</strong> ${esc.MOS_afetivo_escore ?? '—'} (${esc.MOS_afetivo_class || '—'}) | <strong>Emocional/Info:</strong> ${esc.MOS_emocional_info_escore ?? '—'} (${esc.MOS_emocional_info_class || '—'}) | <strong>Interação:</strong> ${esc.MOS_interacao_escore ?? '—'} (${esc.MOS_interacao_class || '—'})<br>
  <strong>SRQ-20 Total:</strong> ${esc.SRQ_escore_total ?? '—'} | <strong>Positivo:</strong> ${esc.SRQ_rastreamento_positivo || '—'} | <strong>Item 17:</strong> ${esc.SRQ_item17_alerta || '—'}</div>
  ${renderSecao('Questionário 1 – Caracterização', itens.q1)}
  ${renderSecao('Questionário 2 – MOS-SSS', itens.q2)}
  ${renderSecao('Questionário 3 – SRQ-20', itens.q3)}
  </body></html>`;

  baixarArquivo(html, `${p.codigo}_ficha_respostas.html`, 'text/html;charset=utf-8');
}

async function exportarTcleCsv() {
  const sb = garantirSupabase();
  const { data, error } = await sb.from('tcle_registros').select('*').eq('modo_teste', false).order('id', { ascending: true });
  if (error) return alert(error.message);

  const matriz = [['codigo', 'aceite', 'data_hora', 'versao_tcle', 'leitura_assistida_confirmada']];
  (data || []).forEach(r => matriz.push([r.codigo, r.aceite, r.data_hora, r.versao_tcle, r.leitura_assistida_confirmada ? 'Sim' : 'Não']));
  baixarCsvUtf8Bom('aceites_tcle_caminho_da_luz.csv', matriz);
}

function exportarRespostasExcel() {
  const rows = montarMatrizParticipantesReais();
  let html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table border="1">';
  rows.forEach(function (r, idx) {
    html += '<tr>' + r.map(c => `<${idx === 0 ? 'th' : 'td'}>${escaparHtml(String(c ?? ''))}</${idx === 0 ? 'th' : 'td'}>`).join('') + '</tr>';
  });
  html += '</table></body></html>';
  baixarArquivo('\uFEFF' + html, 'respostas_pesquisa_caminho_da_luz.xls', 'application/vnd.ms-excel;charset=utf-8');
}

function exportarCodebookCsv() {
  const linhas = [['variavel', 'bloco', 'descricao', 'valores_e_codigos']];
  linhas.push(['codigo', 'Controle', 'Código anônimo do participante', 'P001, P002...']);
  linhas.push(['situacao', 'Controle', 'Situação da aplicação', 'TCLE_ACEITO | EM_ANDAMENTO | CONCLUIDO | INTERROMPIDO | RETIRADO']);
  linhas.push(['forma_aplicacao', 'Controle', 'Forma de preenchimento', 'Autopreenchimento | Lido pelo pesquisador']);

  window.CONFIG_PESQUISA.telas.forEach(function (t) {
    if (!t.perguntas) return;
    t.perguntas.forEach(function (q) {
      if (q.tipo === 'multipla') {
        q.opcoes.forEach(op => linhas.push([op.coluna, t.tituloBloco, `${q.texto} -> ${op.label}`, '1=Marcado | 0=Não marcado | Vazio=Sem resposta']));
        if (q.colunaTexto) linhas.push([q.colunaTexto, t.tituloBloco, `${q.texto} -> Texto Outro`, 'Texto livre']);
        if (q.colunaPnr) linhas.push([q.colunaPnr, t.tituloBloco, `${q.texto} -> Prefiro não responder`, '99=Prefiro não responder']);
      } else if (q.tipo === 'grade') {
        q.linhas.forEach(l => linhas.push([l.coluna, t.tituloBloco, l.label, '1=Usou últimos 12m | 2=Conhece, não usou | 3=Não conhece | 99=PNR']));
      } else {
        const cods = q.opcoes ? q.opcoes.map(o => `${o.valor}=${o.label}`).join(' | ') + ' | 99=Prefiro não responder' : 'Numérico/Texto | 99=Prefiro não responder';
        linhas.push([q.id, t.tituloBloco, q.texto, cods]);
      }
    });
  });

  window.CONFIG_PESQUISA.mosItens.forEach(i => linhas.push([`MOS_${i.num}`, 'MOS-SSS', i.texto, '0=Nunca | 1=Raramente | 2=Às vezes | 3=Quase sempre | 4=Sempre | 99=PNR']));
  linhas.push(['MOS_geral_escore', 'MOS-SSS Escore', 'Escore geral MOS (0 a 100)', '(Soma 19 itens / 76) * 100']);
  window.CONFIG_PESQUISA.srqItens.forEach(i => linhas.push([`SRQ_${i.num}`, 'SRQ-20', i.texto, '1=Sim | 0=Não | 99=PNR']));
  linhas.push(['SRQ_escore_total', 'SRQ-20 Escore', 'Soma dos itens Sim (0 a 20)', '0 a 20']);
  linhas.push(['SRQ_rastreamento_positivo', 'SRQ-20 Escore', 'Rastreamento positivo', 'Sim (>= corte) | Não']);
  linhas.push(['SRQ_item17_alerta', 'SRQ-20 Alerta', 'Resposta afirmativa ao item 17', 'Sim | Não']);

  baixarCsvUtf8Bom('codebook_dicionario_dados.csv', linhas);
}

function baixarCsvUtf8Bom(nomeArquivo, matriz) {
  const csv = matriz.map(linha => linha.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  baixarArquivo('\uFEFF' + csv, nomeArquivo, 'text/csv;charset=utf-8');
}

function baixarArquivo(conteudo, nome, mime) {
  const blob = new Blob([conteudo], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// FOLHAS DE APLICAÇÃO COMPLETAS (FORMULÁRIO COM [X] PARA IMPRIMIR / PDF)
// ============================================================================

function marcarBox(condicao) {
  return condicao ? '<span class="box marcada">X</span>' : '<span class="box">&nbsp;</span>';
}

function gerarHtmlFolhaParticipante(p) {
  const cfg = window.CONFIG_PESQUISA;
  const resp = p.respostas || {};
  const esc = p.escores || {};

  // Q1 em formato formulário completo com todas as opções
  let q1Html = '';
  cfg.telas.forEach(function (t) {
    if (!t.perguntas) return;
    t.perguntas.forEach(function (q) {
      let corpo = '';
      if (q.tipo === 'numero') {
        const ehPnr = Number(resp[q.id]) === 99;
        const val = !ehPnr && resp[q.id] !== undefined && resp[q.id] !== '' ? resp[q.id] : '____';
        corpo = `<div><strong>${escaparHtml(String(val))}</strong> ${q.sufixo || ''} &nbsp;&nbsp; ${marcarBox(ehPnr)} Prefiro não responder</div>`;
      } else if (q.tipo === 'unica') {
        const atual = resp[q.id];
        const opcoesHtml = q.opcoes.map(function (op) {
          const marcada = atual !== undefined && Number(atual) === Number(op.valor);
          const extra = (op.temTexto && marcada && resp[op.colunaTexto]) ? `: <u>${escaparHtml(resp[op.colunaTexto])}</u>` : (op.temTexto ? ': ________' : '');
          return `<span class="opt">${marcarBox(marcada)} ${escaparHtml(op.label)}${extra}</span>`;
        }).join('');
        const pnrMarcado = Number(atual) === 99 && !q.opcoes.some(o => Number(o.valor) === 99);
        corpo = `<div class="opts">${opcoesHtml}${q.permitirPnr !== false ? `<span class="opt">${marcarBox(pnrMarcado)} Prefiro não responder</span>` : ''}</div>`;
      } else if (q.tipo === 'multipla') {
        const ehPnr = Number(resp[q.colunaPnr]) === 99;
        const opcoesHtml = q.opcoes.map(function (op) {
          const marcada = !ehPnr && Number(resp[op.coluna]) === 1;
          const extra = (op.temTexto && marcada && resp[q.colunaTexto]) ? `: <u>${escaparHtml(resp[q.colunaTexto])}</u>` : (op.temTexto ? ': ________' : '');
          return `<span class="opt">${marcarBox(marcada)} ${escaparHtml(op.label)}${extra}</span>`;
        }).join('');
        corpo = `<div class="opts">${opcoesHtml}<span class="opt">${marcarBox(ehPnr)} Prefiro não responder</span></div>`;
      } else if (q.tipo === 'grade') {
        corpo = `<table class="tbl"><thead><tr><th>Serviço (últimos 12 meses)</th>${q.opcoes.map(o => `<th>${escaparHtml(o.label)}</th>`).join('')}<th>PNR</th></tr></thead><tbody>` +
          q.linhas.map(function (l) {
            const v = resp[l.coluna];
            return `<tr><td>${escaparHtml(l.label)}</td>${q.opcoes.map(o => `<td class="c">${marcarBox(v !== undefined && Number(v) === Number(o.valor))}</td>`).join('')}<td class="c">${marcarBox(Number(v) === 99)}</td></tr>`;
          }).join('') + `</tbody></table>`;
      } else if (q.tipo === 'texto_longo') {
        const ehPnr = Number(resp[q.id]) === 99;
        const txt = !ehPnr && resp[q.id] ? escaparHtml(resp[q.id]) : '________________________________________________';
        corpo = `<div class="txt-livre">${txt}</div><div>${marcarBox(ehPnr)} Prefiro não responder</div>`;
      }

      q1Html += `<div class="q-item"><div class="q-tit">${escaparHtml(q.texto)}</div>${corpo}</div>`;
    });
  });

  // Q2 - MOS-SSS
  const mosHtml = `<table class="tbl"><thead><tr><th>Item ("Se você precisar, com que frequência conta com alguém...")</th>${cfg.mosOpcoes.map(o => `<th>${o.label} (${o.valor})</th>`).join('')}<th>PNR</th></tr></thead><tbody>` +
    cfg.mosItens.map(function (item) {
      const v = resp['MOS_' + item.num];
      return `<tr><td><strong>${item.num}.</strong> ${escaparHtml(item.texto)}</td>${cfg.mosOpcoes.map(o => `<td class="c">${marcarBox(v !== undefined && Number(v) === Number(o.valor))}</td>`).join('')}<td class="c">${marcarBox(Number(v) === 99)}</td></tr>`;
    }).join('') + `</tbody></table>`;

  // Q3 - SRQ-20
  const srqHtml = `<table class="tbl"><thead><tr><th>Item (últimos 30 dias)</th><th>Sim (1)</th><th>Não (0)</th><th>PNR</th></tr></thead><tbody>` +
    cfg.srqItens.map(function (item) {
      const v = resp['SRQ_' + item.num];
      return `<tr><td><strong>${item.num}.</strong> ${escaparHtml(item.texto)}</td><td class="c">${marcarBox(v !== undefined && Number(v) === 1)}</td><td class="c">${marcarBox(v !== undefined && Number(v) === 0)}</td><td class="c">${marcarBox(Number(v) === 99)}</td></tr>`;
    }).join('') + `</tbody></table>`;

  // Quadro Uso Exclusivo do Pesquisador
  const encTipos = ['Não foi necessário', 'UBS', 'CAPS', 'CVV', 'Outro'];
  const quadroPesquisador = `
    <div class="quadro-pesquisador">
      <h3>USO EXCLUSIVO DO PESQUISADOR</h3>
      <div class="grid-escores">
        <div><strong>MOS – Apoio Material (0–16):</strong> ${esc.MOS_material_escore ?? '—'} (${esc.MOS_material_class || '—'})</div>
        <div><strong>MOS – Apoio Afetivo (0–12):</strong> ${esc.MOS_afetivo_escore ?? '—'} (${esc.MOS_afetivo_class || '—'})</div>
        <div><strong>MOS – Emocional/Info (0–32):</strong> ${esc.MOS_emocional_info_escore ?? '—'} (${esc.MOS_emocional_info_class || '—'})</div>
        <div><strong>MOS – Interação Social (0–16):</strong> ${esc.MOS_interacao_escore ?? '—'} (${esc.MOS_interacao_class || '—'})</div>
        <div><strong>MOS – Escore Geral (0–100):</strong> ${esc.MOS_geral_escore ?? '—'}</div>
        <div><strong>SRQ-20 Total (0–20):</strong> ${esc.SRQ_escore_total ?? '—'} | <strong>Rastreamento positivo:</strong> ${esc.SRQ_rastreamento_positivo || '—'}</div>
        <div><strong>Item 17 positivo (alerta):</strong> ${esc.SRQ_item17_alerta || '—'}</div>
      </div>
      <div style="margin-top:8px">
        <strong>Encaminhamento realizado:</strong>
        ${encTipos.map(t => `<span class="opt">${marcarBox(p.encaminhamento_tipo === t)} ${t}${t === 'Outro' && p.encaminhamento_outro ? ': <u>' + escaparHtml(p.encaminhamento_outro) + '</u>' : ''}</span>`).join('')}
      </div>
      <div style="margin-top:8px">
        <strong>Observações:</strong> ${p.observacoes_pesquisador ? escaparHtml(p.observacoes_pesquisador) : '________________________________________________'}
      </div>
    </div>
  `;

  return `
    <article class="folha">
      <header class="folha-head">
        <div>
          <div class="inst">${escaparHtml(cfg.instituicao)}</div>
          <div class="tit">${escaparHtml(cfg.titulo)}</div>
        </div>
        <div class="cod-box"><span>CÓDIGO</span><strong>${escaparHtml(p.codigo)}</strong></div>
      </header>
      <div class="meta-bar">
        <span><strong>Data:</strong> ${escaparHtml(p.data_aplicacao || '—')}</span>
        <span><strong>Forma:</strong> ${escaparHtml(p.forma_aplicacao || '—')}</span>
        <span><strong>Situação:</strong> ${escaparHtml(p.situacao)}</span>
      </div>
      <h2>Questionário 1 – Caracterização</h2>
      ${q1Html}
      <h2>Questionário 2 – Escala de Apoio Social do MOS (MOS-SSS)</h2>
      ${mosHtml}
      <h2>Questionário 3 – Self-Reporting Questionnaire (SRQ-20)</h2>
      ${srqHtml}
      ${quadroPesquisador}
    </article>
  `;
}

function abrirDocumentoFolhas(participantes, tituloJanela) {
  if (!participantes || participantes.length === 0) {
    alert('Não há participantes válidos para gerar as folhas de aplicação.');
    return;
  }

  const folhasHtml = participantes.map(gerarHtmlFolhaParticipante).join('');
  const docHtml = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escaparHtml(tituloJanela)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; color: #111; margin: 0; padding: 16px; background: #eee; }
    .toolbar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; background: #1F2A2E; color: #fff; padding: 12px 16px; border-radius: 10px; }
    .toolbar button { background: #F2B95A; color: #111; border: none; padding: 8px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px; }
    .folha { max-width: 820px; margin: 0 auto 24px; background: #fff; padding: 24px 28px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); page-break-after: always; break-after: page; }
    .folha:last-child { page-break-after: auto; break-after: auto; }
    .folha-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #1F5F5B; padding-bottom: 10px; }
    .inst { font-size: 9pt; font-weight: bold; color: #1F5F5B; text-transform: uppercase; }
    .tit { font-size: 11pt; font-weight: bold; margin-top: 4px; }
    .cod-box { border: 2px solid #1F5F5B; border-radius: 6px; padding: 6px 12px; text-align: center; min-width: 90px; }
    .cod-box span { display: block; font-size: 7.5pt; color: #555; }
    .cod-box strong { font-size: 15pt; color: #1F2A2E; }
    .meta-bar { display: flex; flex-wrap: wrap; gap: 18px; background: #F7F5F0; padding: 8px 12px; border-radius: 6px; margin: 10px 0 14px; font-size: 9.5pt; }
    h2 { font-size: 11.5pt; color: #1F5F5B; border-bottom: 1px solid #D6D0C2; padding-bottom: 3px; margin: 16px 0 8px; }
    .q-item { margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px dotted #E3DED2; break-inside: avoid; }
    .q-tit { font-weight: bold; margin-bottom: 4px; font-size: 10pt; }
    .opts { display: flex; flex-wrap: wrap; gap: 6px 14px; }
    .opt { display: inline-flex; align-items: center; gap: 5px; font-size: 9.5pt; }
    .box { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border: 1.5px solid #333; font-size: 9pt; font-weight: bold; line-height: 1; }
    .box.marcada { background: #1F5F5B; color: #fff; border-color: #1F5F5B; }
    .txt-livre { padding: 6px 8px; background: #F7F5F0; border-radius: 4px; margin: 4px 0; font-style: italic; }
    .tbl { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 9pt; }
    .tbl th, .tbl td { border: 1px solid #C9C3B5; padding: 4px 6px; text-align: left; }
    .tbl th { background: #EEEAE0; text-align: center; }
    .tbl th:first-child { text-align: left; }
    .tbl td.c { text-align: center; width: 68px; }
    .quadro-pesquisador { margin-top: 14px; border: 2px solid #1F2A2E; border-radius: 6px; padding: 10px 14px; background: #F7F5F0; break-inside: avoid; font-size: 9.5pt; }
    .quadro-pesquisador h3 { margin: 0 0 8px; font-size: 10pt; color: #1F2A2E; }
    .grid-escores { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .folha { box-shadow: none; margin: 0; padding: 10mm; max-width: none; border-radius: 0; }
      .box.marcada { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style></head><body>
  <div class="toolbar">
    <span><strong>${escaparHtml(tituloJanela)}</strong> (${participantes.length} folha(s))</span>
    <button onclick="window.print()">Imprimir / Salvar em PDF</button>
  </div>
  ${folhasHtml}
  </body></html>`;

  const janela = window.open('', '_blank', 'width=960,height=900');
  if (janela) {
    janela.document.write(docHtml);
    janela.document.close();
    janela.focus();
  } else {
    baixarArquivo(docHtml, 'folhas_aplicacao_pesquisa.html', 'text/html;charset=utf-8');
  }
}

function exportarTodasFolhasAplicacao() {
  const validos = estadoApp.dadosPainel
    .filter(p => !p.modo_teste && p.situacao !== 'PRE_CADASTRADO' && p.situacao !== 'RETIRADO')
    .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)));
  abrirDocumentoFolhas(validos, 'Folhas de Aplicação – Pesquisa Caminho da Luz');
}

function exportarFolhaIndividual(codigo) {
  const p = estadoApp.dadosPainel.find(x => x.codigo === codigo);
  if (!p) return;
  abrirDocumentoFolhas([p], `Folha de Aplicação – ${p.codigo}`);
}

function escaparHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
