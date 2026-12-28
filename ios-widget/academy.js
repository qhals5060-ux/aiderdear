// Variables used by Scriptable.
// icon-color: deep-blue; icon-glyph: book-open;
// 문해와 사유 · iPhone 홈 화면 위젯
// Scriptable에서 이 스크립트를 저장하고 ▶︎로 미리 봅니다.
// 홈 화면에 Scriptable 위젯을 추가한 후 '위젯 편집'에서 이 스크립트를 선택합니다.
// 소형 위젯은 'Parameter'에 일정, 학생, 알림 중 하나를 입력합니다. 기본은 일정입니다.

const base = 'https://aiderdear-1bbca.web.app/?app=1&open=';
const actions = [
  { route: 'schedule', title: '일정', icon: 'calendar' },
  { route: 'students', title: '학생', icon: 'person.2.fill' },
  { route: 'notifications', title: '알림', icon: 'bell.fill' },
];
const parameter = String(args.widgetParameter || '').trim();
const chosen = actions.find(item => parameter === item.title || parameter === item.route) || actions[0];
const family = config.widgetFamily || 'medium';
const small = family === 'small';
const large = ['large', 'extraLarge', 'extraLargePortrait'].includes(family);
const navy = new Color('#202c48');
const blue = new Color('#28558e');
const pale = new Color('#ecf3fd');
const white = new Color('#ffffff');

const today = new Date();
const date = `${today.getMonth() + 1}월 ${today.getDate()}일`;
const day = '일월화수목금토'[today.getDay()];
const widget = new ListWidget();
widget.refreshAfterDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
widget.url = base + chosen.route;

function label(parent, value, font, color) {
  const text = parent.addText(value);
  text.font = font;
  text.textColor = color;
  text.lineLimit = 1;
  text.minimumScaleFactor = 0.75;
  return text;
}

function symbol(parent, name, size, color) {
  const glyph = SFSymbol.named(name);
  if (!glyph) return;
  glyph.applyFont(Font.mediumSystemFont(size));
  const icon = parent.addImage(glyph.image);
  icon.imageSize = new Size(size, size);
  icon.tintColor = color;
}

// 앱과 같은 로고를 기기에서 그려 외부 이미지 요청 없이 표시합니다.
function logo() {
  const canvas = new DrawContext();
  canvas.size = new Size(96, 64);
  canvas.opaque = false;
  canvas.respectScreenScale = true;
  const p = (x, y) => new Point(x - 16, y - 30);
  const outline = new Path();
  outline.move(p(23, 43));
  outline.addLine(p(23, 81));
  outline.addQuadCurve(p(30, 88), p(23, 88));
  outline.addLine(p(63, 88));
  outline.addLine(p(82, 46));
  outline.addLine(p(104, 88));
  outline.addLine(p(84, 88));
  outline.move(p(61, 72));
  outline.addLine(p(61, 48));
  outline.addLine(p(30, 48));
  outline.addCurve(p(30, 36), p(22, 48), p(22, 36));
  outline.addLine(p(61, 36));
  outline.addLine(p(61, 41));
  outline.addLine(p(30, 41));
  canvas.setLineWidth(4.5);
  canvas.setStrokeColor(white);
  canvas.addPath(outline);
  canvas.strokePath();
  const sprout = new Path();
  sprout.move(p(83, 81));
  sprout.addCurve(p(73, 72), p(76, 81), p(73, 78));
  sprout.addCurve(p(83, 81), p(79, 72), p(83, 76));
  sprout.addCurve(p(95, 69), p(83, 73), p(87, 69));
  sprout.addCurve(p(83, 81), p(95, 77), p(91, 81));
  const accent = new Color('#ffad62');
  canvas.setFillColor(accent);
  canvas.addPath(sprout);
  canvas.fillPath();
  canvas.fillRect(new Rect(65, 49, 4.5, 11));
  return canvas.getImage();
}

function compactLink(parent, item) {
  const button = parent.addStack();
  button.layoutVertically();
  button.url = base + item.route;
  button.backgroundColor = item === chosen ? white : pale;
  button.cornerRadius = 13;
  button.setPadding(11, 0, 10, 0);
  const top = button.addStack();
  top.addSpacer();
  symbol(top, item.icon, 20, blue);
  top.addSpacer();
  button.addSpacer(5);
  const bottom = button.addStack();
  bottom.addSpacer();
  label(bottom, item.title, Font.semiboldSystemFont(13), navy);
  bottom.addSpacer();
}

function rowLink(item) {
  const row = widget.addStack();
  row.centerAlignContent();
  row.backgroundColor = white;
  row.cornerRadius = small ? 11 : 14;
  if (!small) row.url = base + item.route;
  const padding = small ? 10 : 16;
  row.setPadding(padding, padding, padding, padding);
  symbol(row, item.icon, small ? 15 : 20, blue);
  row.addSpacer(small ? 6 : 12);
  label(row, item.title, Font.semiboldSystemFont(small ? 14 : 16), navy);
  row.addSpacer();
  symbol(row, 'chevron.right', 12, blue);
}

function home() {
  widget.backgroundColor = navy;
  const padding = small ? 13 : large ? 19 : 15;
  widget.setPadding(padding, padding, padding, padding);
  const header = widget.addStack();
  header.centerAlignContent();
  header.addImage(logo()).imageSize = small ? new Size(24, 16) : new Size(33, 22);
  header.addSpacer(6);
  label(header, '문해와 사유', Font.boldSystemFont(small ? 13 : 16), white);
  header.addSpacer();
  if (small || large) {
    widget.addSpacer();
    label(widget, `${date} ${day}${large ? '요일' : ''}`, Font.boldSystemFont(small ? 19 : 25), white);
  } else {
    label(header, `${date} ${day}요일`, Font.mediumSystemFont(13), pale);
  }
  widget.addSpacer();
  if (small) {
    rowLink(chosen);
  } else if (large) {
    actions.forEach((item, i) => {
      if (i) widget.addSpacer(9);
      rowLink(item);
    });
  } else {
    const links = widget.addStack();
    actions.forEach((item, i) => {
      if (i) links.addSpacer(8);
      compactLink(links, item);
    });
  }
}

if (family === 'accessoryCircular') {
  symbol(widget, chosen.icon, 21, white);
  label(widget, chosen.title, Font.semiboldSystemFont(12), white).centerAlignText();
} else if (family === 'accessoryInline') {
  widget.addText(`문해와 사유 · ${chosen.title}`);
} else if (family === 'accessoryRectangular') {
  label(widget, `${date} ${day}요일`, Font.mediumSystemFont(12), white);
  widget.addSpacer(3);
  label(widget, `문해와 사유 · ${chosen.title}`, Font.boldSystemFont(15), white);
} else {
  home();
}

Script.setWidget(widget);
if (config.runsInApp) await widget.presentMedium();
Script.complete();
