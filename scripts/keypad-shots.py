"""Memory Sequence as a real keypad, photographed by day and by night, and once more for each lit key.
Made with Blender's Python module, rendered with Cycles on the processor (about fifteen minutes):

  python3 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy
  OUT=<folder> /tmp/bl/bin/python scripts/keypad-shots.py 40 100 memory:day memory:night memlit:day memlit:night
  python3 scripts/keypad-pack.py <folder>

The two numbers are samples and size in percent; "16 40" is a quick look."""
import bpy, math, sys, json, os
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

OUT = os.environ['OUT'].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)

# ---------- basics
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .035; s.cycles.adaptive_min_samples = 12; s.cycles.max_bounces = 8
    s.cycles.transmission_bounces = 8
    s.cycles.sample_clamp_indirect = 6
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    return s

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c) + (1,)

def mat(name, color='#ffffff', rough=.4, metal=0, coat=0, trans=0, emit=None, power=0, sss=0, ior=1.45, aniso=0, image=None, bump=0, bumpscale=200):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = srgb(color); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.12, .12, .12)
    b.inputs['Anisotropic'].default_value = aniso
    if emit: b.inputs['Emission Color'].default_value = srgb(emit); b.inputs['Emission Strength'].default_value = power
    if image:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bumpscale; n.inputs['Detail'].default_value = 3
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .004
        c = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs['Fac'], u.inputs['Height']); nt.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m

def rounded(name, w, d, h, r, bevel, material, loc=(0,0,0), seg=6, corner=24):
    """A slab with rounded corners (r, from above) and a soft edge (bevel). Its bottom sits on loc.z."""
    pts = []
    for cx, cy, a0 in ((w/2-r, d/2-r, 0), (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180), (w/2-r, -d/2+r, 270)):
        for i in range(corner+1):
            a = math.radians(a0 + 90*i/corner); pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    n = len(pts)
    v = [(x, y, 0) for x, y in pts] + [(x, y, h) for x, y in pts]
    f = [tuple(reversed(range(n))), tuple(range(n, 2*n))] + [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50); b.harden_normals = False
    for p in me.polygons: p.use_smooth = True
    e = o.modifiers.new('n', 'WEIGHTED_NORMAL'); e.keep_sharp = False
    me.materials.append(material)
    return o

def group(objs, loc=(0,0,0), rot=0, scale=1, tilt=(0,0)):
    """Move a finished object as one piece."""
    e = bpy.data.objects.new('group', None); bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(rot)); e.scale = (scale,)*3
    return e

def area(loc, target, size, power, color='#ffffff', sizey=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = srgb(color)[:3]; l.size = size
    if sizey: l.shape = 'RECTANGLE'; l.size_y = sizey
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y')
    o.visible_camera = False; return o

def world(color, strength):
    b = bpy.context.scene.world.node_tree.nodes['Background'] if 'Background' in bpy.context.scene.world.node_tree.nodes else None
    if b is None:
        nt = bpy.context.scene.world.node_tree; b = nt.nodes.new('ShaderNodeBackground'); o = next((n for n in nt.nodes if n.type == 'OUTPUT_WORLD'), None) or nt.nodes.new('ShaderNodeOutputWorld')
        nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs[0].default_value = srgb(color); b.inputs[1].default_value = strength

def floor(material=None):
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0,0,0)); o = bpy.context.object
    o.is_shadow_catcher = True
    o.data.materials.append(material or mat('floor', '#ffffff', .6)); return o

def camera(loc, target, lens=85, shift=(0,0), fstop=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.shift_x, c.shift_y = shift
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y')
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or target)-Vector(loc)).length
    bpy.context.scene.camera = o; return o

def render(name, w, h, samples, scale=100):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = scale
    s.cycles.samples = samples; s.render.use_persistent_data = False; s.render.filepath = OUT + name + '.png'
    bpy.ops.render.render(write_still=True)

# ---------- the keypad, about 2 units wide, standing on z=0
def pad(lit=None):
    """Memory Sequence: his nine keys, as a real keypad."""
    alu = mat('alu', '#d5d8de', .34, 1, bump=.12, bumpscale=900)
    capm = mat('cap', '#f6f7f9', .28, 0, coat=.35, sss=.25)
    well = mat('well', '#30343c', .6)
    base = rounded('base', 2.5, 2.5, .26, .46, .06, alu)
    objs = [base]; keys = []
    for i in range(9):
        x, y = (i % 3 - 1)*.74, (1 - i//3)*.74
        objs.append(rounded('well%d' % i, .665, .665, .03, .17, .01, well, (x, y, .245)))
        k = rounded('key%d' % i, .62, .62, .23, .15, .07, capm, (x, y, .262), seg=10); objs.append(k); keys.append(k)
    return objs, keys

# ---------- the shots
def soft_day(k=1.0):
    world('#ffffff', .34*k)
    area((-4.5, 1, 5.5), (0, 0, .3), 4, 330*k); area((5, 2, 4), (0, 0, .3), 3, 90*k, '#eef3ff'); area((0, -6, 6), (0, 0, .3), 5, 110*k)

def soft_night():
    world('#8fa3c8', .05)
    area((-3.5, 4.5, 3.4), (0, 0, .3), 3.5, 330, '#ffe6c8', 1); area((5, 1.5, 3), (0, 0, .3), 1.6, 130, '#a9c0ff', 3); area((-1, -5, 6), (0, 0, .3), 5, 62, '#fff2e2')

SHOTS = {}
def shot(f): SHOTS[f.__name__] = f; return f

# The game's nine key colours, a little deeper, as light
FLASH = [[242,110,100],[250,160,80],[245,210,90],[120,215,105],[80,205,190],[105,165,240],[140,140,240],[190,130,232],[240,120,180]]

@shot
def memory(night, samples, scale):
    reset(); objs, keys = pad(); group(objs, rot=-24); floor()
    cam = camera((0, -9.2, 7.4), (0, .02, .1), 88)
    (soft_night if night else soft_day)()
    bpy.context.view_layer.update()
    render('memory-' + ('night' if night else 'day'), 1600, 1200, samples, scale)
    if not night:
        s = bpy.context.scene; s.render.resolution_percentage = 100; quads = []
        for k in keys:
            r = .31; z = .23; q = []
            for x, y in ((-r, r), (r, r), (r, -r), (-r, -r)):
                p = world_to_camera_view(s, cam, k.matrix_world @ Vector((x, y, z))); q.append((round(p.x, 4), round(1-p.y, 4)))
            quads.append(q)
        json.dump(quads, open(OUT+'memory-keys.json', 'w'))

@shot
def memlit(night, samples, scale):
    """Each key lit in turn, in the same photo: only the part of the picture its light reaches."""
    boxes = {}
    for i in ([4, 0] if samples < 20 else range(9)):
        reset(); objs, keys = pad(); group(objs, rot=-24); floor()
        c = '#%02x%02x%02x' % tuple(FLASH[i])
        keys[i].data.materials.clear(); keys[i].data.materials.append(mat('lit', c, .4, emit=c, power=2.4 if night else 1.1))
        keys[i].location.z -= .07
        cam = camera((0, -9.2, 7.4), (0, .02, .1), 88); (soft_night if night else soft_day)()
        s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 1600, 1200; bpy.context.view_layer.update()
        p = world_to_camera_view(s, cam, keys[i].matrix_world @ Vector((0, 0, .12)))
        s.render.use_border = True; s.render.use_crop_to_border = True
        x0, y0 = round(max(0, p.x-.17), 4), round(max(0, p.y-.2), 4)
        s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = x0, x0+.34, y0, y0+.4
        boxes[i] = [x0, round(1-y0-.4, 4), .34, .4]
        render('memory-%s-lit-%d' % ('night' if night else 'day', i), 1600, 1200, samples, scale)
    json.dump(boxes, open(OUT+'memory-lit.json', 'w'))

if __name__ == '__main__':
    a = sys.argv[1:]; samples = int(a[0]); scale = int(a[1])
    for spec in a[2:]:
        n, _, t = spec.partition(':'); SHOTS[n](t == 'night', samples, scale)
