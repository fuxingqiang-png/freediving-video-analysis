"""Render the localized model from report.mjs to two A4 pages."""
import io
import json
import os
from pathlib import Path
import re
import sys

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics as fonts
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

data = json.load(sys.stdin)
out = io.BytesIO()
c = Canvas(out, pagesize=A4)
c.setTitle(data["title"])
c.setAuthor("FREEDIVEXQ")
W, H = A4
L, R = 35, W - 35
width = R - L
ink, muted, teal, rust = "#15393f", "#526f74", "#00797c", "#b34d19"
line, pale, warm = "#d0dfde", "#eef6f5", "#fff5e8"
normal, bold = "Helvetica", "Helvetica-Bold"
if re.search(r"[\u3400-\u9fff]", json.dumps(data, ensure_ascii=False)):
    font_dir = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    path = os.environ.get("REPORT_FONT") or font_dir / "msyh.ttc"
    if Path(path).is_file():
        fonts.registerFont(TTFont("Report", str(path)))
        normal = bold = "Report"
        if not os.environ.get("REPORT_FONT") and (font_dir / "msyhbd.ttc").is_file():
            fonts.registerFont(TTFont("ReportBold", str(font_dir / "msyhbd.ttc")))
            bold = "ReportBold"
    else:
        fonts.registerFont(UnicodeCIDFont("STSong-Light"))
        normal = bold = "STSong-Light"
elif os.environ.get("REPORT_FONT"):
    fonts.registerFont(TTFont("Report", os.environ["REPORT_FONT"]))
    normal = bold = "Report"


def text(x, y, val, size=10, color=ink, heavy=False, align="left", limit=width):
    s = str(val)
    font = bold if heavy else normal
    length = fonts.stringWidth(s, font, size)
    if length > limit:
        size *= limit / length
        if size < 6.5:
            raise ValueError("Text too wide for two pages. Shorten labels or use HTML.")
    c.setFont(font, size)
    c.setFillColor(HexColor(color))
    draw = {"left": c.drawString, "right": c.drawRightString, "center": c.drawCentredString}
    draw[align](x, H - y, s)


def box(x, y, w, h, color=pale, radius=0):
    c.setFillColor(HexColor(color))
    c.roundRect(x, H-y-h, w, h, radius, fill=1, stroke=0)


def rule(x, y, end, bottom, color=line, weight=0.6):
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(weight)
    c.line(x, H-y, end, H-bottom)


def wrap(para, w, size):
    row = ""
    for word in re.findall(r"\([a-z/]+\)|[a-zA-Z0-9.’-]+|.", str(para)):
        if fonts.stringWidth(row + word, normal, size) > w and row:
            yield row.rstrip()
            row = ""
        row = (row + word).lstrip()
    if row:
        yield row


def strip(y, val, warn=False, size=9.15):
    if not val:
        return y
    lines = list(wrap(val, width - 22, size))
    h = len(lines) * (size + 4) + 14
    box(L, y, width, h, warm if warn else pale)
    box(L, y, 2, h, rust if warn else teal)
    for i, s in enumerate(lines):
        text(L+10, y+size+7+i*(size+4), s, size, limit=width-20)
    return y+h+8


def heading(page, title):
    text(L, 42, "F R E E D I V E X Q", 9, teal, True)
    text(R, 42, data["discipline"], 10, teal, True, "right")
    text(L, 74, title, 20, ink, True)
    rule(L, 784, R, 784)
    text(L, 802, data["footer"], 8.5, muted, limit=width-96)
    text(R, 802, data["page"+str(page)], 8.5, muted, False, "right")


def chart(y, h):
    series = data["series"]
    count = len(series[0])
    colors = [teal, rust]
    caps = [max([.1]+[v for v in values if v is not None])*1.12 for values in series]
    for j, color in enumerate(colors):
        x = L + 4 + j*200
        if j:
            box(x-3, y-23, 6, 6, color)
        else:
            c.setFillColor(HexColor(color))
            c.circle(x, H-y+20, 3, fill=1, stroke=0)
        text(x+9, y-17, data["legend"][j], 9, color, limit=183)
    for i in range(5):
        yy = y+h*(1-i/4)
        rule(L+33, yy, R-33, yy)
        for j in range(2):
            text(R-27 if j else L+27, yy+3, f"{caps[j]*i/4:.2f}", 8,
                 colors[j], False, "left" if j else "right", 28)
    xs = [W/2] if count == 1 else [L+50+i*(width-100)/(count-1) for i in range(count)]
    for i, x in enumerate(xs):
        text(x, y+h+22, i+1, 8.5, muted, False, "center")
    points = [[None if v is None else y+h*(1-v/caps[j]) for v in row]
              for j, row in enumerate(series)]
    for j, vals in enumerate(points):
        for i in range(1, count):
            if vals[i] is not None and vals[i-1] is not None:
                rule(xs[i-1], vals[i-1], xs[i], vals[i], colors[j], 1.7)
    for j, vals in enumerate(points):
        for i, yy in enumerate(vals):
            if yy is None:
                continue
            x = xs[i]
            if j:
                box(x-2.7, yy-2.7, 5.4, 5.4, colors[j])
            else:
                c.setFillColor(HexColor(colors[j]))
                c.circle(x, H-yy, 3.2, fill=1, stroke=0)
            other = points[1-j][i]
            above = other is None or yy < other or (yy == other and j == 1)
            if count <= 12:
                label = f"{series[j][i]:.3f}"
                pos = yy + (-7 if above else 12)
                span = fonts.stringWidth(label, bold, 8)
                box(x-span/2-1, pos-7, span+2, 8, "#ffffff")
                text(x, pos, label, 8, colors[j], True, "center")

def table(y, height):
    labels = data["headings"]
    n_actions = len(labels)-7
    sizes = [33, 58, 46, 46, 57] + [61]*n_actions + [53, 66]
    widths = [width*w/sum(sizes) for w in sizes]
    x = L
    for label, w in zip(labels, widths):
        lines = [label] if data['lang'].startswith('zh') else list(wrap(label, w-5, 8.5))
        for i, part in enumerate(lines):
            text(x+w/2, y+16+10*i-5*(len(lines)-1), part, 8.5, muted, True, "center", w-3)
        x += w
    y += 26
    rule(L, y, R, y)
    for i, row in enumerate(data["tableRows"]+[data["totalRow"]]):
        last = i == len(data["tableRows"])
        x = L
        if last:
            box(L, y, width, height)
        for val, w in zip(row, widths):
            text(x+w/2, y+height/2+3, val, min(9.8, height*.61), ink, last, "center", w-4)
            x += w
        y += height
        rule(L, y, R, y)
    return y


heading(1, data["title"])
text(L, 96, data["meta"], 10, muted)
w = (width-21)/4
for i, (label, val) in enumerate(data["facts"]):
    x = L+i*(w+7)
    box(x, 110, w, 52, pale, 5)
    text(x+9, 128, label, 9, muted, limit=w-18)
    text(x+9, 150, val, 15, teal, True, limit=w-18)
y = strip(172, data["summary"])
text(L, y+15, data["chartTitle"], 12.5, ink, True)
n = len(data["tableRows"])
events = data["events"]
cols = min(8, len(events))
event_rows = (len(events)+cols-1)//cols
remaining = 778-y-55-38-26-40-19-event_rows*33
for key in ["first100", "warnings"]:
    if data[key]:
        remaining -= 22+13*len(list(wrap(data[key], width-22, 9)))
h = min(128, max(66, remaining-(n+1)*20))
rh = min(27, (remaining-h)/(n+1))
if rh < 13:
    raise ValueError("Too many laps or notes for two pages. Generate HTML for the full table.")
chart(y+55, h)
y += 55+h+38
text(L, y, data["tableTitle"], 12.5, ink, True)
y = table(y+4, rh)
text(L, y+15, data["note"], 8.7, muted)
text(L, y+38, data["eventsTitle"], 12, ink, True)
for i, (key, val) in enumerate(events):
    x = L+(i % cols+.5)*width/cols
    top = y+55+33*(i//cols)
    text(x, top, key, 8.4, muted, False, "center", width/cols-4)
    text(x, top+14, val, 9.8, ink, True, "center", width/cols-4)
y = strip(y+48+33*event_rows, data["first100"], size=9)
y = strip(y, data["warnings"], True, 9)
if y > 789:
    raise ValueError("Notes exceed page. Generate HTML for the complete report.")
c.showPage()
heading(2, data["rulesTitle"])
top = strip(95, data["poolRule"], True, 9.4)+6
w = (width-12)/2
height = (730-top-33)/4
for i, (label, *paragraphs) in enumerate(data["rules"]):
    x, y = L+(i%2)*(w+12), top+(i//2)*(height+11)
    box(x, y, w, height, pale, 5)
    text(x+11, y+21, label, 11, teal, True, limit=w-22)
    for size in [9.7, 9.4, 9, 8.6, 8.2]:
        groups = [list(wrap(p, w-24, size)) for p in paragraphs]
        if 32+sum(map(len, groups))*(size+3)+5*(len(groups)-1) <= height-4:
            break
    yy = y+40
    for lines in groups:
        for part in lines:
            text(x+11, yy, part, size, limit=w-21)
            yy += size+3
        yy += 5
    if yy-size-8 > y+height-4:
        raise ValueError("Rule text does not fit the page.")
strip(742, data["formula"].replace("≈", "~") if data["lang"] == "en" else data["formula"])
c.showPage()
c.save()
Path(sys.argv[1]).write_bytes(out.getvalue())
