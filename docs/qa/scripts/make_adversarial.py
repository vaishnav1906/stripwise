import sys, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont
D = sys.argv[1]; random.seed(99)
F = "C:/Windows/Fonts/arialbd.ttf"; R = "C:/Windows/Fonts/arial.ttf"
def strip(name, brand, lines, mrp, faint_line=None):
    w, h = 1400, 900
    img = Image.new("RGB", (w, h), (196, 199, 204)); d = ImageDraw.Draw(img)
    for _ in range(9000):
        x, y = random.randrange(w), random.randrange(h); c = random.randrange(170, 235); d.point((x, y), fill=(c, c, c + 4))
    d.text((50, 40), brand, font=ImageFont.truetype(F, 78), fill=(20, 40, 140))
    y = 160
    for i, ln in enumerate(lines):
        col = (150, 150, 155) if i == faint_line else (25, 25, 30)   # a faint (worn/glare) line, still on the strip
        d.text((55, y), ln, font=ImageFont.truetype(R, 34), fill=col); y += 50
    d.text((55, y + 20), mrp, font=ImageFont.truetype(F, 34), fill=(25, 25, 30))
    img.filter(ImageFilter.GaussianBlur(0.6)).save(f"{D}/img/{name}", quality=85)
strip("adv-storvas-cp-10.jpg", "STORVAS CP 10", ["Atorvastatin and Clopidogrel Capsules", "Each capsule contains:", "Atorvastatin Calcium IP eq. to Atorvastatin 10 mg", "Clopidogrel Bisulphate IP eq. to Clopidogrel 75 mg", "Sun Pharmaceutical Industries Ltd."], "M.R.P. Rs. 167.23 for 15 Capsules")
strip("adv-storvas-cp-10-faint-clopidogrel.jpg", "STORVAS CP 10", ["Atorvastatin and Clopidogrel Capsules", "Each capsule contains:", "Atorvastatin Calcium IP eq. to Atorvastatin 10 mg", "Clopidogrel Bisulphate IP eq. to Clopidogrel 75 mg", "Sun Pharmaceutical Industries Ltd."], "M.R.P. Rs. 167.23 for 15 Capsules", faint_line=3)
strip("adv-telma-h.jpg", "TELMA-H", ["Telmisartan and Hydrochlorothiazide Tablets IP", "Each uncoated tablet contains:", "Telmisartan IP 40 mg", "Hydrochlorothiazide IP 12.5 mg", "Glenmark Pharmaceuticals Ltd."], "M.R.P. Rs. 158.00 for 15 Tablets")
strip("adv-telma-h-faint-hctz.jpg", "TELMA-H", ["Telmisartan and Hydrochlorothiazide Tablets IP", "Each uncoated tablet contains:", "Telmisartan IP 40 mg", "Hydrochlorothiazide IP 12.5 mg", "Glenmark Pharmaceuticals Ltd."], "M.R.P. Rs. 158.00 for 15 Tablets", faint_line=3)
strip("adv-pan-d.jpg", "PAN-D", ["Pantoprazole (Gastro-resistant) and Domperidone", "(Prolonged-release) Capsules", "Each capsule contains:", "Pantoprazole Sodium eq. to Pantoprazole 40 mg", "Domperidone 30 mg", "Alkem Laboratories Ltd."], "M.R.P. Rs. 199.00 for 15 Capsules")
print("ok")
