/**
 * ============================================================================
 * CÁLCULO AUTOMÁTICO DOS ESCORES (MOS-SSS e SRQ-20)
 * Arquivo: scoring.js
 * ============================================================================
 */
(function (global) {
  function classificarDimensaoMos(escore, faixas) {
    if (escore <= faixas[0]) return 'Baixa';
    if (escore <= faixas[1]) return 'Média';
    return 'Alta';
  }

  function calcularEscores(respostas, config) {
    const regraMos = (config && config.mos_regra_faltantes) || 'incompleto';
    const corteSrq = parseInt((config && config.srq_ponto_corte) || '8', 10);
    const out = {};

    const dimensoes = [
      { nome: 'material', itens: [1, 2, 3, 4], faixas: [6, 13] },
      { nome: 'afetivo', itens: [5, 6, 7], faixas: [4, 10] },
      { nome: 'emocional_info', itens: [8, 9, 10, 11, 12, 13, 14, 15], faixas: [12, 28] },
      { nome: 'interacao', itens: [16, 17, 18, 19], faixas: [6, 13] }
    ];

    let somaGeral = 0;
    let totalRespondidosGeral = 0;
    let algumMos = false;

    dimensoes.forEach(function (dim) {
      let somaDim = 0;
      let respondidosDim = 0;

      dim.itens.forEach(function (num) {
        const raw = respostas['MOS_' + num];
        if (raw !== '' && raw !== null && raw !== undefined) {
          const val = Number(raw);
          if (!isNaN(val) && val >= 0 && val <= 4) {
            somaDim += val;
            respondidosDim++;
            somaGeral += val;
            totalRespondidosGeral++;
            algumMos = true;
          }
        }
      });

      if (respondidosDim === 0) {
        out['MOS_' + dim.nome + '_escore'] = '';
        out['MOS_' + dim.nome + '_class'] = '';
      } else if (respondidosDim < dim.itens.length) {
        if (regraMos === 'media_dimensao') {
          const escoreImputado = Math.round((somaDim / respondidosDim) * dim.itens.length);
          out['MOS_' + dim.nome + '_escore'] = escoreImputado;
          out['MOS_' + dim.nome + '_class'] = classificarDimensaoMos(escoreImputado, dim.faixas);
        } else {
          out['MOS_' + dim.nome + '_escore'] = '';
          out['MOS_' + dim.nome + '_class'] = 'Incompleto';
        }
      } else {
        out['MOS_' + dim.nome + '_escore'] = somaDim;
        out['MOS_' + dim.nome + '_class'] = classificarDimensaoMos(somaDim, dim.faixas);
      }
    });

    if (!algumMos) {
      out.MOS_geral_escore = '';
    } else if (totalRespondidosGeral === 19) {
      out.MOS_geral_escore = Number(((somaGeral / 76) * 100).toFixed(1));
    } else if (regraMos === 'media_dimensao' && totalRespondidosGeral > 0) {
      const somaImputada = (somaGeral / totalRespondidosGeral) * 19;
      out.MOS_geral_escore = Number(((somaImputada / 76) * 100).toFixed(1));
    } else {
      out.MOS_geral_escore = '';
    }

    // SRQ-20
    let somaSrq = 0;
    let respondidosSrq = 0;
    for (let i = 1; i <= 20; i++) {
      const raw = respostas['SRQ_' + i];
      if (raw !== '' && raw !== null && raw !== undefined) {
        const val = Number(raw);
        if (val === 0 || val === 1) {
          somaSrq += val;
          respondidosSrq++;
        }
      }
    }

    if (respondidosSrq > 0) {
      out.SRQ_escore_total = somaSrq;
      out.SRQ_rastreamento_positivo = somaSrq >= corteSrq ? 'Sim' : 'Não';
    } else {
      out.SRQ_escore_total = '';
      out.SRQ_rastreamento_positivo = '';
    }

    const v17 = respostas.SRQ_17;
    if (v17 === 1 || v17 === '1') out.SRQ_item17_alerta = 'Sim';
    else if (v17 === 0 || v17 === '0') out.SRQ_item17_alerta = 'Não';
    else out.SRQ_item17_alerta = '';

    return out;
  }

  global.PESQUISA_SCORING = { calcularEscores: calcularEscores };
})(typeof window !== 'undefined' ? window : globalThis);
