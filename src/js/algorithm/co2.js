// ===== Треньор за проветряване — масов баланс на CO₂ (отговорник: Алекс, Етап 4; код, генериран с ИИ — виж AUTHORSHIP_AI_USAGE) =====
// Моделът е от Digital Twin на класната стая (проект reNOSEvate).
//
//   dC/dt = N·G/V − λ·(C − C_out)
//
//   C     — CO₂ в стаята (ppm)          N — брой хора
//   G     — CO₂ от един човек (m³/ч)    V — обем на стаята (m³)
//   λ     — обмен на въздуха (пъти/ч)   C_out — CO₂ навън (~420 ppm)
//
// Точно решение (C₀ — CO₂ в началото):
//   C(t) = Cₛ + (C₀ − Cₛ)·e^(−λt),     Cₛ = C_out + N·G / (λ·V)   ← стойността, към която клони

/** Обмен на въздуха (пъти на час) според прозорците. */
export const WINDOW_ACH = { closed: 0.7, tilted: 2.5, open: 6 };

/** CO₂ от един ученик в покой: 0,0045 L/s = 0,0162 m³/ч. */
export const CO2_PER_PERSON_M3H = 0.0045 * 3.6;

/**
 * @param room { people, volume (m³), c0 (ppm), ach (1/ч), cOut = 420 }
 * @returns { steady, at(minutes), minutesTo(limit) }
 */
export function co2Model({ people, volume, c0, ach, cOut = 420 }) {
  if (!(volume > 0) || !(ach > 0)) throw new Error('volume и ach трябва да са > 0');
  const genPpmPerHour = people * CO2_PER_PERSON_M3H / volume * 1e6;     // m³ → ppm (части на милион)
  const steady = cOut + genPpmPerHour / ach;

  /** CO₂ след `minutes` минути. */
  const at = minutes => steady + (c0 - steady) * Math.exp(-ach * minutes / 60);

  /**
   * След колко минути CO₂ ще стигне `limit`. Решаваме C(t) = limit:
   *   t = −ln((limit − Cₛ) / (C₀ − Cₛ)) / λ
   * Граничен случай: ако Cₛ е от същата страна на limit като C₀ → никога (Infinity).
   */
  const minutesTo = limit => {
    if (c0 === limit) return 0;
    const reaches = c0 < limit ? steady > limit : steady < limit;
    return reaches ? -Math.log((limit - steady) / (c0 - steady)) / ach * 60 : Infinity;
  };

  return { steady, at, minutesTo };
}

/**
 * Съвет за учителя.
 * @returns {{ status: 'now'|'soon'|'later'|'never', minutesToLimit, ventilateMinutes, steady, model }}
 *   soon — 1000 ppm се достига преди края на часа (45 мин)
 *   ventilateMinutes — минути в междучасието (празна стая, отворени прозорци), за да падне под 700 ppm
 */
export function ventilationAdvice(room, { limit = 1000, lessonMinutes = 45, target = 700 } = {}) {
  const model = co2Model(room);
  const minutesToLimit = model.minutesTo(limit);
  const endOfLesson = Math.max(room.c0, model.at(lessonMinutes));
  const breakModel = co2Model({ people: 0, volume: room.volume, c0: endOfLesson, ach: WINDOW_ACH.open, cOut: room.cOut });
  const ventilateMinutes = Math.max(2, Math.ceil(breakModel.minutesTo(target)));
  const status = room.c0 >= limit ? 'now'
    : minutesToLimit === Infinity ? 'never'
    : minutesToLimit < lessonMinutes ? 'soon' : 'later';
  return { status, minutesToLimit, ventilateMinutes, steady: model.steady, model };
}
