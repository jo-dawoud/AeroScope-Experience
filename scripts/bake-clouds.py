"""Bake original cloud density volumes into small shaded WebP impostors."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import zoom, shift, gaussian_filter

N=120
grid=np.linspace(-1,1,N,dtype=np.float32)
x,y,z=np.meshgrid(grid,grid,grid,indexing="xy")
output=Path("public/clouds")
output.mkdir(exist_ok=True)
for variant in range(8):
    rng=np.random.default_rng(8192+variant)
    mass=np.full_like(x,-1.)
    for _ in range(12):
        cx=rng.uniform(-.64,.64)
        cy=rng.uniform(-.26,.32)*(1-abs(cx))
        cz=rng.uniform(-.38,.38)
        rx=rng.uniform(.19,.39)
        ry=rng.uniform(.21,.52)*(1-.35*abs(cx))
        rz=rng.uniform(.21,.52)
        lobe=1-np.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2+((z-cz)/rz)**2)
        mass=np.maximum(mass,lobe)
    noise=np.zeros_like(x)
    for size,amplitude in [(7,.27),(15,.17),(33,.10),(60,.05)]:
        octave=rng.uniform(-1,1,(size,size,size)).astype(np.float32)
        noise+=zoom(octave,N/size,order=1)*amplitude
    density=np.clip((mass+noise-.025)*3.1,0,1)
    density*=np.clip((1-np.maximum.reduce((abs(x),abs(y),abs(z))))*9,0,1)
    depth=np.zeros_like(density)
    for i in range(1,19,2):
        depth+=shift(density,(-i, i*.46, -i*.17),order=1,prefilter=False)
    direct=np.exp(-depth*.22)
    alpha=np.zeros((N,N),np.float32)
    pixels=np.zeros((N,N,3),np.float32)
    for j in range(N):
        opacity=(1-np.exp(-density[:,:,j]*.19))*(1-alpha)
        shade=direct[:,:,j,None]
        color=np.array([.53,.66,.80])+shade*np.array([.47,.34,.20])
        pixels+=opacity[:,:,None]*color
        alpha+=opacity
    alpha=gaussian_filter(alpha,.55)
    rgba=np.concatenate((np.clip(pixels/np.maximum(alpha[:,:,None],.002),0,1),alpha[:,:,None]),2)
    img=Image.fromarray((rgba[::-1]*255).astype(np.uint8),"RGBA")
    img.save(output/f"bank-{variant}.webp",lossless=True)
