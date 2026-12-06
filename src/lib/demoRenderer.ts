/**
 * Renders a crisp, animated 60 FPS interactive product demo window directly onto
 * the HTML5 Canvas when no live screen capture is active, allowing users to test
 * backgrounds, padding, corner radius, shadow, aspect ratios, and 1.75x Smooth Zoom.
 */
export function renderDemoWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  nowMs: number
): void {
  const s = width / 1280;
  const t = nowMs / 1000;

  ctx.save();
  ctx.translate(x, y);

  // Base window surface
  ctx.fillStyle = '#0C0E13';
  ctx.fillRect(0, 0, width, height);

  // Top macOS-style app titlebar
  const titleBarH = 44 * s;
  ctx.fillStyle = '#13161E';
  ctx.fillRect(0, 0, width, titleBarH);

  // Titlebar bottom divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(0, titleBarH - 1 * s, width, 1 * s);

  // Window controls (subtle macOS dots)
  const dotY = titleBarH / 2;
  const dotColors = ['#FF5F56', '#FFBD2E', '#27C93F'];
  dotColors.forEach((color, idx) => {
    ctx.beginPath();
    ctx.arc((22 + idx * 20) * s, dotY, 5.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  // Centered address / workspace pill-free title
  ctx.font = `500 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#8A8F98';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('northstar.app  /  Релиз 2.4', width / 2, dotY);

  // Left sidebar inside demo window
  const sideW = 220 * s;
  const bodyY = titleBarH;
  const bodyH = height - titleBarH;

  ctx.fillStyle = '#101218';
  ctx.fillRect(0, bodyY, sideW, bodyH);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(sideW - 1 * s, bodyY, 1 * s, bodyH);

  // Workspace name in demo sidebar
  ctx.textAlign = 'left';
  ctx.font = `600 ${14 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#F2F3F5';
  ctx.fillText('Northstar Core', 22 * s, bodyY + 34 * s);

  // Demo sidebar navigation items
  const navItems = ['Обзор', 'Задачи', 'Релизы', 'Аналитика', 'Сборки', 'Настройки'];
  const activeIndex = 2;
  navItems.forEach((label, idx) => {
    const itemY = bodyY + (66 + idx * 38) * s;
    if (idx === activeIndex) {
      ctx.fillStyle = 'rgba(94, 106, 210, 0.16)';
      ctx.beginPath();
      ctx.roundRect(12 * s, itemY - 14 * s, sideW - 24 * s, 30 * s, 7 * s);
      ctx.fill();
      ctx.fillStyle = '#F2F3F5';
      ctx.font = `600 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
    } else {
      ctx.fillStyle = '#8A8F98';
      ctx.font = `500 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.fillText(label, 24 * s, itemY + 1 * s);
  });

  // Subtle demo hint at bottom of sidebar
  ctx.font = `400 ${11.5 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#5C626E';
  ctx.fillText('Кликните по кадру', 22 * s, height - 38 * s);
  ctx.fillText('для зума 1.75×', 22 * s, height - 22 * s);

  // Main workspace content area
  const mainX = sideW + 40 * s;
  const mainW = width - sideW - 80 * s;
  const headerY = bodyY + 40 * s;

  // Header title & action button
  ctx.textAlign = 'left';
  ctx.font = `600 ${24 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#F2F3F5';
  ctx.fillText('Релиз 2.4 — Подготовка сборки', mainX, headerY);

  ctx.font = `400 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#8A8F98';
  ctx.fillText('Ветка main  ·  18 коммитов  ·  Автосборка готова', mainX, headerY + 26 * s);

  // Primary CTA inside demo UI
  const btnW = 148 * s;
  const btnH = 34 * s;
  const btnX = mainX + mainW - btnW;
  const btnY = headerY - 12 * s;
  ctx.fillStyle = '#5E6AD2';
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 7 * s);
  ctx.fill();
  ctx.font = `600 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('Опубликовать', btnX + btnW / 2, btnY + btnH / 2 + 1 * s);

  // 3 clean metric columns separated by hairline dividers
  const metricsY = headerY + 62 * s;
  const metricH = 82 * s;
  const gap = 18 * s;
  const colW = (mainW - gap * 2) / 3;

  const liveLatency = (41.2 + Math.sin(t * 1.4) * 1.6).toFixed(1);
  const metrics = [
    { label: 'Готовность релиза', value: '84%', sub: '15 из 18 задач' },
    { label: 'Покрытие тестами', value: '96.4%', sub: '+1.2% за неделю' },
    { label: 'Медианный отклик', value: `${liveLatency} мс`, sub: 'Стабильная нагрузка' },
  ];

  metrics.forEach((m, i) => {
    const cx = mainX + i * (colW + gap);
    ctx.fillStyle = '#12151D';
    ctx.beginPath();
    ctx.roundRect(cx, metricsY, colW, metricH, 10 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1 * s;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `500 ${12 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#8A8F98';
    ctx.fillText(m.label, cx + 18 * s, metricsY + 23 * s);

    ctx.font = `600 ${24 * s}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#F2F3F5';
    ctx.fillText(m.value, cx + 18 * s, metricsY + 52 * s);

    ctx.font = `400 ${11.5 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#5C626E';
    ctx.fillText(m.sub, cx + 18 * s, metricsY + 70 * s);
  });

  // Live 60 FPS throughput wave panel
  const chartY = metricsY + metricH + 22 * s;
  const chartH = Math.max(150 * s, bodyH * 0.3);

  ctx.fillStyle = '#12151D';
  ctx.beginPath();
  ctx.roundRect(mainX, chartY, mainW, chartH, 10 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1 * s;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `600 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#F2F3F5';
  ctx.fillText('Пропускная способность API (60 FPS)', mainX + 20 * s, chartY + 26 * s);

  ctx.textAlign = 'right';
  ctx.font = `500 ${12 * s}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#8A8F98';
  ctx.fillText('req/s · live', mainX + mainW - 20 * s, chartY + 26 * s);

  // Grid lines inside chart
  const plotX = mainX + 20 * s;
  const plotY = chartY + 46 * s;
  const plotW = mainW - 40 * s;
  const plotH = chartH - 66 * s;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1 * s;
  for (let g = 0; g <= 3; g++) {
    const gy = plotY + (plotH * g) / 3;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Smooth animated spline wave
  const points = 42;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const u = i / points;
    const px = plotX + u * plotW;
    const wave =
      Math.sin(u * 7.2 - t * 1.8) * 0.22 +
      Math.cos(u * 3.8 + t * 0.9) * 0.16 +
      Math.sin(u * 12.0 - t * 2.4) * 0.06;
    const py = plotY + plotH * (0.52 - wave);
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }

  // Area fill under curve
  ctx.save();
  ctx.lineTo(plotX + plotW, plotY + plotH);
  ctx.lineTo(plotX, plotY + plotH);
  ctx.closePath();
  const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
  areaGrad.addColorStop(0, 'rgba(94, 106, 210, 0.28)');
  areaGrad.addColorStop(1, 'rgba(94, 106, 210, 0.0)');
  ctx.fillStyle = areaGrad;
  ctx.fill();
  ctx.restore();

  // Stroke curve
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const u = i / points;
    const px = plotX + u * plotW;
    const wave =
      Math.sin(u * 7.2 - t * 1.8) * 0.22 +
      Math.cos(u * 3.8 + t * 0.9) * 0.16 +
      Math.sin(u * 12.0 - t * 2.4) * 0.06;
    const py = plotY + plotH * (0.52 - wave);
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.strokeStyle = '#6E7BF2';
  ctx.lineWidth = 2.2 * s;
  ctx.stroke();

  // Task checklist rows below chart
  const listY = chartY + chartH + 22 * s;
  const rowH = 40 * s;
  const tasks = [
    { id: 'NS-412', title: 'Аппаратное ускорение композитинга Canvas 60 FPS', status: 'Готово', color: '#30A46C' },
    { id: 'NS-418', title: 'Плавный зум камеры с кривой cubic ease-in-out', status: 'Готово', color: '#30A46C' },
    { id: 'NS-421', title: 'Сведение микрофона и звука вкладки через Web Audio', status: 'Проверка', color: '#5E6AD2' },
    { id: 'NS-425', title: 'Адаптивный экспорт видео до 4K (24 Mbps)', status: 'В работе', color: '#E5A00D' },
  ];

  const availableRows = Math.min(tasks.length, Math.floor((height - listY - 16 * s) / rowH));
  const highlightedRow = Math.floor((t * 0.45) % Math.max(1, availableRows));

  for (let i = 0; i < availableRows; i++) {
    const task = tasks[i];
    const ry = listY + i * rowH;

    if (i === highlightedRow) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.roundRect(mainX - 8 * s, ry, mainW + 16 * s, rowH - 2 * s, 6 * s);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(mainX, ry + rowH - 1 * s, mainW, 1 * s);

    ctx.textAlign = 'left';
    ctx.font = `500 ${12 * s}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#5C626E';
    ctx.fillText(task.id, mainX + 6 * s, ry + rowH / 2);

    ctx.font = `500 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#E4E6EB';
    ctx.fillText(task.title, mainX + 76 * s, ry + rowH / 2);

    ctx.textAlign = 'right';
    ctx.font = `500 ${12 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = task.color;
    ctx.fillText(task.status, mainX + mainW - 8 * s, ry + rowH / 2);
  }

  // Subtle animated pointer gliding smoothly inside demo window
  const cursorCycle = (t * 0.25) % 1;
  const easeCursor =
    cursorCycle < 0.5
      ? 2 * cursorCycle * cursorCycle
      : 1 - Math.pow(-2 * cursorCycle + 2, 2) / 2;
  const cursorX = mainX + mainW * (0.28 + easeCursor * 0.54);
  const cursorY = chartY + chartH * (0.48 - Math.sin(easeCursor * Math.PI) * 0.26);

  ctx.save();
  ctx.translate(cursorX, cursorY);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8 * s;
  ctx.shadowOffsetY = 3 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 17 * s);
  ctx.lineTo(4.6 * s, 13.2 * s);
  ctx.lineTo(8.2 * s, 20.5 * s);
  ctx.lineTo(10.8 * s, 19.2 * s);
  ctx.lineTo(7.3 * s, 12.0 * s);
  ctx.lineTo(12.6 * s, 12.0 * s);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#090A0D';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
