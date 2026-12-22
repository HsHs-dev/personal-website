"""Product shots for the Work room: each project as one real object, on an empty backdrop (alpha), by day
and by night. Made with Blender's Python module, rendered with Cycles on the processor (about half an hour):

  python3 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy
  FONTS=<ttf folder> GALLERY=<clone of frontend-mentors-challenges-gallery> OUT=<folder> \\
    /tmp/bl/bin/python scripts/work-shots.py 40 100 family:day memory:day memory:night memlit:day memlit:night \\
    brutal server gitlet:day gallery:day types:day family:night gitlet:night gallery:night types:night
  python3 scripts/work-shots-pack.py <folder>

The two numbers are samples and size in percent; "16 40" is a quick look. FONTS holds Archivo Black 400 and
Inter 600 and 700 as .ttf (from @fontsource/archivo-black and @fontsource/inter)."""
import bpy, math, sys, json, os
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

F = os.environ['FONTS'].rstrip('/') + '/'
FM = os.environ['GALLERY'].rstrip('/') + '/'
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

def text(body, font, size, material, loc, extrude=0, rot=(0,0,0), align='CENTER', bevel=0, spacing=1):
    c = bpy.data.curves.new(body, 'FONT'); c.body = body; c.font = bpy.data.fonts.load(F+font, check_existing=True)
    c.size = size; c.extrude = extrude; c.bevel_depth = bevel; c.align_x = align; c.align_y = 'CENTER'; c.space_character = spacing
    o = bpy.data.objects.new(body, c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot
    c.materials.append(material); return o

def cylinder(a, b, r, material, verts=48):
    a, b = Vector(a), Vector(b); d = b-a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=verts, location=(a+b)/2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    o.data.materials.append(material); return o

def sphere(loc, r, material):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48, location=loc)
    o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(material); return o

def tube(points, r, material):
    c = bpy.data.curves.new('tube', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 10; c.resolution_u = 32
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(points)-1)
    for p, (co, h) in zip(s.bezier_points, points):
        p.co = co; p.handle_left = Vector(co)-Vector((h, 0, 0)); p.handle_right = Vector(co)+Vector((h, 0, 0))
    o = bpy.data.objects.new('tube', c); bpy.context.collection.objects.link(o); c.materials.append(material); return o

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

# ---------- the six objects, each about 2 units wide, standing on z=0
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

def tomato():
    """Brutal Tomato: the flat page with its hard offset shadows, given actual thickness."""
    red = mat('red', '#c93636', .42, coat=.25); black = mat('ink', '#070707', .5); white = mat('paper', '#ffffff', .38); yellow = mat('yel', '#ffc94d', .4)
    up = (math.radians(90), 0, 0)
    objs = []
    def plate(w, h, t, m, x, z, y, r=.02, bev=.012):   # an upright plate: x across, z up, y towards the back
        o = rounded('p', w, h, t, r, bev, m, (x, y, z)); o.rotation_euler = up; objs.append(o); return o
    plate(2.9, 2.0, .42, black, 0, 1.04, .42, .05)
    plate(2.78, 1.88, .1, red, 0, 1.04, .02, .03)
    objs.append(text('25:00', 'archivo-black-latin-400-normal.ttf', .92, black, (.045, -.10, 1.285), .035, up))
    objs.append(text('25:00', 'archivo-black-latin-400-normal.ttf', .92, white, (0, -.16, 1.33), .045, up, bevel=.004))
    plate(1.06, .42, .12, black, .05, .52, -.08)
    b = plate(1.06, .42, .14, white, 0, .57, -.14)
    objs.append(text('START', 'archivo-black-latin-400-normal.ttf', .2, black, (0, -.285, .57), .006, up))
    return objs

def chip():
    """The web server: 482 lines in the 40-pin package the first x86 came in."""
    body = mat('epoxy', '#0b0b0d', .46, bump=.35, bumpscale=260); pin = mat('tin', '#d9d6cf', .22, 1); ink = mat('laser', '#dfe2e8', .6); dim = mat('laser2', '#a4a8b1', .6)
    objs = [rounded('body', 5.2, 1.36, .26, .04, .035, body, (0, 0, .30)), rounded('body2', 5.24, 1.40, .10, .04, .03, body, (0, 0, .24))]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.12, segments=48, ring_count=24, location=(-2.36, -.44, .555)); d = bpy.context.object; d.scale = (1, 1, .08); d.data.materials.append(mat('dot', '#1a1a1d', .3)); objs.append(d)
    for i in range(20):
        x = -2.375 + i*.25
        for s in (-1, 1):
            objs.append(rounded('leg', .11, .2, .035, .012, .008, pin, (x, s*.77, .275)))
            objs.append(rounded('leg', .11, .035, .16, .012, .008, pin, (x, s*.86, .15)))
            objs.append(rounded('leg', .055, .03, .20, .01, .006, pin, (x, s*.86, -.0)))
    z = .5625
    objs.append(text('x86-64 WEB SERVER', 'inter-latin-700-normal.ttf', .30, ink, (-2.05, .30, z), .0005, align='LEFT'))
    objs.append(text('482 LINES OF ASSEMBLY', 'inter-latin-600-normal.ttf', .185, ink, (-2.05, -.06, z), .0005, align='LEFT', spacing=1.04))
    objs.append(text('NO LIBC   HASSAN SIDDIG 2026', 'inter-latin-600-normal.ttf', .15, dim, (-2.05, -.36, z), .0005, align='LEFT', spacing=1.06))
    return objs

def graph():
    """Gitlet: a history you could pick up. Two lines of commits, one branch, one merge."""
    steel = mat('steel', '#e4e6ea', .12, 1); rod = mat('rod', '#c4c8d0', .24, 1); branch = mat('branch', '#f1572b', .22, .0, coat=.8); brod = mat('brod', '#f1572b', .3, coat=.5)
    y, z = 0, .17; objs = []
    xs = [-2.4, -1.5, -.6, .3, 1.2, 2.1]
    objs.append(cylinder((xs[0], y, z), (xs[-1], y, z), .035, rod))
    for i, x in enumerate(xs): objs.append(sphere((x, y, z), .17, steel))
    h = 1.02
    objs.append(tube([((xs[1], y, z), .45), ((xs[2]+.05, y+h, z), .3)], .035, brod))
    objs.append(tube([((xs[3]+.05, y+h, z), .3), ((xs[4], y, z), .45)], .035, brod))
    objs.append(cylinder((xs[2]+.05, y+h, z), (xs[3]+.05, y+h, z), .035, brod))
    for x in (xs[2]+.05, xs[3]+.05): objs.append(sphere((x, y+h, z), .17, branch))
    return objs

CARDS = ['qr-code-component/preview.jpg', 'blog-preview-card/preview.jpg', 'recipe-page-main/preview.jpg', 'social-links-profile-main/preview.jpg', 'testimonials-grid-section-main/Screenshot.png',
         'time-tracking-dashboard-main/Screenshot.png', 'product-preview-card-component-main/final.png', 'meet-landing-page/Screenshot.png', 'newsletter-sign-up-with-success-message-main/Screenshot.png',
         'four-card-feature-section-master/Screenshot.png', 'article-preview-component-master/Screenshot.png']
def cards(n=11, gap=.46):
    """The Frontend Mentor gallery: its eleven pages as thin glass-fronted plates in a row."""
    edge = mat('edge', '#dfe3ea', .3, 1); objs = []
    for i, src in enumerate(CARDS[:n]):
        x = (i-(n-1)/2)*gap
        w, h = 1.62, 1.14
        p = rounded('card', w, h, .045, .07, .012, edge, (0, 0, 0))
        m = mat('shot%d' % i, rough=.25, coat=.4, image=FM+src)
        iw, ih = bpy.data.images[-1].size if False else m.node_tree.nodes['Image Texture'].image.size
        # The picture: a rounded face with its own UVs, cropped to the plate's shape (cover, from the top)
        o = rounded('face', w-.05, h-.05, .004, .05, 0, m, (0, 0, .046)); me = o.data; uv = me.uv_layers.new()
        ar = (w-.05)/(h-.05); ia = iw/ih; sx, sy = (ar/ia, 1) if ia > ar else (1, ia/ar)
        for poly in me.polygons:
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                u, t = v.x/(w-.05), v.y/(h-.05)
                uv.data[li].uv = (.5+u*sx, (1-sy/2)+t*sy)
        e = bpy.data.objects.new('cg', None); bpy.context.collection.objects.link(e)
        p.parent = e; o.parent = e
        e.rotation_euler = (math.radians(90), 0, math.radians(-40)); e.location = (x, 0, h/2)
        objs.append(e)
    return objs

def blocks():
    """The TypeScript coursework: a block of sockets. Only the right shape goes in."""
    blue = mat('anod', '#2f74c0', .3, 1, bump=.08, bumpscale=900); white = mat('peg', '#f2f3f5', .3, coat=.4); dark = mat('sock', '#0c1f36', .5)
    base = rounded('base', 3.0, 1.16, .5, .2, .045, blue); objs = [base]
    def cutter(o):
        m = base.modifiers.new('cut', 'BOOLEAN'); m.object = o; m.solver = 'EXACT'; base.modifiers.move(len(base.modifiers)-1, 0); o.hide_render = True; o.display_type = 'WIRE'
    def prism(n, r, h, loc, rot=0, m=white, bev=.02):
        if n == 4: return rounded('sq', r*1.42, r*1.42, h, .03, bev, m, loc)
        if n > 20: return rounded('ci', r*2, r*2, h, r*.999, bev, m, loc, corner=32)
        pts = [(r*math.cos(math.radians(90+120*i)), r*math.sin(math.radians(90+120*i))) for i in range(3)]
        v = [(x, y, 0) for x, y in pts]+[(x, y, h) for x, y in pts]
        me = bpy.data.meshes.new('tri'); me.from_pydata(v, [], [(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)]); o = bpy.data.objects.new('tri', me); bpy.context.collection.objects.link(o); o.location = loc
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 5; me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o
    # circle seated, square seated half way, triangle waiting beside its socket
    for n, x in ((48, -.95), (4, 0), (3, .95)):
        r = .335 if n != 3 else .40; dy = -.07 if n == 3 else 0
        c = prism(n, r, .6, (x, dy, .12), bev=0, m=dark); cutter(c); objs.append(c)
    objs.append(prism(48, .322, .52, (-.95, 0, .13)))
    objs.append(prism(4, .322, .52, (0, 0, .34)))
    objs.append(prism(3, .385, .52, (2.12, -.34, 0)))
    return objs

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

@shot
def brutal(night, samples, scale):
    reset(); group(tomato(), rot=-22); floor(mat('fl', '#d14343', .6))
    camera((0, -11, 2.5), (.02, 0, .98), 92); world('#ffffff', .5)
    area((-5, -5, 7), (0, 0, 1), 1.4, 900); area((6, -3, 4), (0, 0, 1), 4, 120)
    render('brutal', 1600, 1200, samples, scale)

@shot
def server(night, samples, scale):
    reset(); group(chip(), rot=24); floor(mat('fl', '#101014', .35))
    camera((0, -9.5, 6.2), (0, 0, .1), 56); world('#ffffff', .05)
    area((-5, 4, 3.5), (0, 0, .4), 5, 260, '#dfe8ff', .8); area((4, 5, 5), (0, 0, .4), 4, 330, '#ffffff', 1.2); area((0, -4, 7), (0, 0, .4), 5, 90); area((2, -7, 1.4), (0, 0, .2), 5, 130, '#fff1de', .8)
    render('server', 1600, 1000, samples, scale)

@shot
def gitlet(night, samples, scale):
    reset(); group(graph(), loc=(.1, -.3, 0), rot=14); floor()
    camera((0, -9.5, 5.2), (0, .1, .15), 64)
    (soft_night if night else soft_day)()
    render('gitlet-' + ('night' if night else 'day'), 1600, 1000, samples, scale)

@shot
def gallery(night, samples, scale):
    reset(); group(cards(), rot=0); floor()
    camera((0, -11, 3.2), (0, 0, .5), 61)
    (soft_night if night else soft_day)()
    if night: area((-6, -8, 4), (0, 0, .5), 5, 220)
    render('gallery-' + ('night' if night else 'day'), 1600, 900, samples, scale)

@shot
def types(night, samples, scale):
    reset(); group(blocks(), loc=(-.3, 0, 0), rot=-20); floor()
    camera((0, -9.2, 6.2), (0, 0, .2), 82)
    (soft_night if night else soft_day)()
    render('types-' + ('night' if night else 'day'), 1600, 1000, samples, scale)

@shot
def family(night, samples, scale):
    """The line-up at the top of the room."""
    reset()
    group(cards(), loc=(-3.1, 2.5, 0), rot=6, scale=1.0)
    group(tomato(), loc=(1.75, 2.0, 0), rot=-14, scale=.98)
    group(blocks(), loc=(4.45, .5, 0), rot=-22, scale=.68)
    group(pad()[0], loc=(-3.7, -.35, 0), rot=-24, scale=.8)
    group(chip(), loc=(.15, -.35, 0), rot=12, scale=.66)
    group(graph(), loc=(2.6, -1.9, 0), rot=8, scale=.62)
    floor(); cam = camera((0, -17, 6.2), (.35, .3, .62), 52)
    # Where each object stands in the photo, for its link: [left, top, width, height] as fractions
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 2400, 1000; bpy.context.view_layer.update(); spots = {}
    for name, e in zip(('frontend-mentor-gallery', 'brutal-tomato', 'typescript-applications', 'memory-sequence', 'assembly-server', 'gitlet'), [o for o in bpy.data.objects if o.name.startswith('group')]):
        xs, ys = [], []
        for o in e.children_recursive:
            if o.type == 'EMPTY' or o.hide_render: continue
            for c in o.bound_box:
                p = world_to_camera_view(s, cam, o.matrix_world @ Vector(c)); xs.append(p.x); ys.append(1-p.y)
        spots[name] = [round(v, 3) for v in (min(xs), min(ys), max(xs)-min(xs), max(ys)-min(ys))]
    json.dump(spots, open(OUT+'family-spots.json', 'w'))
    if night:
        world('#8fa3c8', .03); area((-7, 7, 5), (0, 0, .3), 6, 1300, '#ffe6c8', 2); area((9, 3, 4), (0, 0, .3), 3, 560, '#a9c0ff', 4); area((-3, -11, 8), (0, 0, .3), 7, 620, '#fff2e2')
    else:
        world('#ffffff', .36); area((-8, 1, 9), (0, 0, .3), 6, 1250); area((8, 2, 7), (0, 0, .3), 5, 330, '#eef3ff'); area((0, -11, 9), (0, 0, .3), 7, 620)
    render('family-' + ('night' if night else 'day'), 2400, 1000, samples, scale)

if __name__ == '__main__':
    a = sys.argv[1:]; samples = int(a[0]); scale = int(a[1])
    for spec in a[2:]:
        n, _, t = spec.partition(':'); SHOTS[n](t == 'night', samples, scale)
