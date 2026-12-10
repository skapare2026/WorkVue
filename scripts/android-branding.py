"""Bake the existing WORKVUE crest into Android resources; input must be an actual local PNG."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import sys
root = Path(__file__).resolve().parent.parent / 'android/app/src/main/res'
crest = Image.open(sys.argv[1]).convert('RGBA')
navy = '#102D43'
for density, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    folder = root / f'mipmap-{density}'; folder.mkdir(parents=True,exist_ok=True)
    icon = Image.new('RGBA',(size,size),navy); scaled = crest.resize((int(size*.76),int(size*.76)),Image.Resampling.LANCZOS)
    icon.alpha_composite(scaled,((size-scaled.width)//2,(size-scaled.height)//2))
    icon.save(folder/'ic_launcher.png');icon.save(folder/'ic_launcher_round.png')
    foreground = Image.new('RGBA',(size*108//48,size*108//48))
    scaled = crest.resize((size,size),Image.Resampling.LANCZOS)
    foreground.alpha_composite(scaled,((foreground.width-size)//2,(foreground.height-size)//2));foreground.save(folder/'ic_launcher_foreground.png')
for path in root.glob('drawable*/splash.png'):
    # Preserve the generated Android density and orientation dimensions.
    with Image.open(path) as prior: dims=prior.size
    canvas=Image.new('RGBA',dims,navy); width=min(dims)//4
    logo=crest.resize((width,width),Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo,((dims[0]-width)//2,(dims[1]-width)//2));canvas.save(path)
print('Generated launcher and splash resources from the supplied crest.')
