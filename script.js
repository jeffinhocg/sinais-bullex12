const candlesM1 = [
  { open: 100, close: 107, high: 108, low: 99 },
  { open: 107, close: 100, high: 109, low: 99 },
  { open: 100, close: 100.5, high: 101, low: 99 },
  { open: 101, close: 108, high: 109, low: 101 },
  { open: 108, close: 102, high: 110, low: 101 },
];

// Simulação de M5
const candlesM5 = [
  { open: 105, close: 110, high: 112, low: 104 },
  { open: 110, close: 113, high: 115, low: 108 }
];

let lastSignal = 'NEUTRO';
let cooldown = false;

function EMA(period, data) {
  let k = 2 / (period + 1);
  let ema = data[0].close;
  for (let i = 1; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
  }
  return ema;
}

function classificarVela(c) {
  const corpo = Math.abs(c.close - c.open);
  const range = c.high - c.low;
  const corpoPerc = corpo / range;
  const pavioSuperior = c.high - Math.max(c.close, c.open);
  const pavioInferior = Math.min(c.close, c.open) - c.low;

  if (corpoPerc < 0.1) return 'Doji';
  if (corpoPerc > 0.9 && pavioSuperior < 0.05 && pavioInferior < 0.05) return 'Marubozu';
  if (c.close > c.open && corpoPerc > 0.6) return 'Engolfo de alta';
  if (c.open > c.close && corpoPerc > 0.6) return 'Engolfo de baixa';
  if (pavioInferior > corpo * 2) return 'Martelo';
  if (pavioSuperior > corpo * 2) return 'Martelo Invertido';
  return 'Neutra';
}

function tendencia(candles) {
  let altas = 0, baixas = 0;
  for (let c of candles.slice(-5)) {
    if (c.close > c.open) altas++;
    else if (c.close < c.open) baixas++;
  }
  return altas > baixas ? 'ALTA' : baixas > altas ? 'BAIXA' : 'LATERAL';
}

function volatilidadeAdaptativa(candles) {
  let ranges = candles.map(c => c.high - c.low);
  let media = ranges.reduce((a,b) => a+b, 0) / ranges.length;
  let atual = ranges[ranges.length - 1];
  return { media, atual, ok: atual >= media * 0.2 };
}

function confirmarRompimento(candleAtual, candleAnterior) {
  if (candleAtual.close > candleAnterior.high) return true;
  if (candleAtual.close < candleAnterior.low) return true;
  return false;
}

function direcaoM5() {
  const ult = candlesM5[candlesM5.length - 1];
  return ult.close > ult.open ? 'ALTA' : ult.close < ult.open ? 'BAIXA' : 'LATERAL';
}

function analisarCandle(c, i) {
  if (cooldown) {
    cooldown = false;
    return { sinal: 'NEUTRO', debug: 'Cooldown rápido' };
  }

  const tipo = classificarVela(c);
  const tendenciaAtual = tendencia(candlesM1);
  const ema5 = EMA(5, candlesM1);
  const vol = volatilidadeAdaptativa(candlesM1);
  const rompimento = confirmarRompimento(c, candlesM1[i - 1] || c);
  const m5 = direcaoM5();

  let sinal = 'NEUTRO';
  let motivo = [];

  if (!vol.ok) motivo.push('Volatilidade baixa');

  if (tipo === 'Engolfo de alta' && tendenciaAtual === 'ALTA' && c.close > ema5 && rompimento && m5 === 'ALTA') {
    sinal = 'CALL'; motivo.push('Engolfo + tendência + EMA + rompimento + M5 confirmando');
  }
  if (tipo === 'Engolfo de baixa' && tendenciaAtual === 'BAIXA' && c.close < ema5 && rompimento && m5 === 'BAIXA') {
    sinal = 'PUT'; motivo.push('Engolfo + tendência + EMA + rompimento + M5 confirmando');
  }
  if (tipo === 'Marubozu' && m5 === tendenciaAtual && rompimento) {
    sinal = c.close > c.open ? 'CALL' : 'PUT';
    motivo.push('Marubozu + rompimento + M5 confirmando');
  }

  if (sinal !== 'NEUTRO' && lastSignal !== sinal) {
    cooldown = false;
  } else if (sinal !== 'NEUTRO') {
    cooldown = true;
  }

  lastSignal = sinal === 'NEUTRO' ? lastSignal : sinal;

  return {
    tipo,
    sinal,
    debug: `Tipo: ${tipo}\nEMA5: ${ema5.toFixed(2)}\nTendência M1: ${tendenciaAtual}\nTendência M5: ${m5}\nVolatilidade: ${vol.atual.toFixed(2)} (Média: ${vol.media.toFixed(2)})\nRompimento: ${rompimento}\nMotivo: ${motivo.join(' | ')}`
  };
}

function exibirResultado(res) {
  const el = document.getElementById("sinal");
  const info = document.getElementById("infoDebug");
  const som = document.getElementById("somAlerta");

  el.textContent = res.sinal;
  el.className = "sinal " + res.sinal.toLowerCase();
  info.textContent = res.debug;

  if (res.sinal === 'CALL' || res.sinal === 'PUT') som.play();
}

let index = 0;
setInterval(() => {
  const candle = candlesM1[index % candlesM1.length];
  const resultado = analisarCandle(candle, index);
  exibirResultado(resultado);
  index++;
}, 60000);
