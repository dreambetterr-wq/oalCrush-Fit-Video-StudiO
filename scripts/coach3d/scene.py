"""Build the 3D coach in Blender and render with Cycles.

Run with the bpy venv:  /opt/bpyenv/bin/python scripts/coach3d/scene.py --pose stand --cam full_34 --out x.png
"""
import argparse
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import coach as C  # noqa: E402
from sdf import build, Prim  # noqa: E402
from poses import POSES  # noqa: E402


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


# ------------------------------------------------------------ materials

def nodes(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    return nt, nt.nodes, nt.links


def principled(name, color, rough=0.5, **kw):
    m = bpy.data.materials.new(name)
    nt, N, L = nodes(m)
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = color if len(color) == 4 else tuple(color) + (1,)
    b.inputs['Roughness'].default_value = rough
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m, nt, N, L, b


def add_bump(N, L, b, scale, strength, detail=4.0, kind='noise', distance=0.001, extra=None):
    if kind == 'noise':
        t = N.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        out = t.outputs['Fac']
    else:
        t = N.new('ShaderNodeTexWave')
        t.inputs['Scale'].default_value = scale
        t.inputs['Distortion'].default_value = 6
        t.inputs['Detail'].default_value = detail
        t.bands_direction = 'Z'
        out = t.outputs['Fac']
    tc = N.new('ShaderNodeTexCoord')
    L.new(tc.outputs['Object'], t.inputs['Vector'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = strength
    bp.inputs['Distance'].default_value = distance
    L.new(out, bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return bp


def attr(N, name):
    a = N.new('ShaderNodeAttribute')
    a.attribute_type = 'GEOMETRY'
    a.attribute_name = name
    return a.outputs['Fac']


def mix_rgb(N, L, fac, c1, c2):
    m = N.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    L.new(fac, m.inputs['Factor'])
    for sock, c in ((m.inputs[6], c1), (m.inputs[7], c2)):
        if isinstance(c, tuple):
            sock.default_value = c
        else:
            L.new(c, sock)
    return m.outputs[2]


def mat_skin():
    m, nt, N, L, b = principled('Skin', srgb('#C98B62'), 0.46,
                                **{'Subsurface Weight': 0.22, 'Subsurface Scale': 0.006,
                                   'Specular IOR Level': 0.45, 'Coat Weight': 0.0})
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
    # colour variation: lips, mouth line, stubble shadow, warmer cheeks/ears
    base = srgb('#E0A67F')
    noise = N.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 60
    tc = N.new('ShaderNodeTexCoord')
    L.new(tc.outputs['Object'], noise.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = srgb('#BD7F58')
    ramp.color_ramp.elements[1].color = srgb('#D3976D')
    L.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    col = ramp.outputs['Color']
    col = mix_rgb(N, L, attr(N, 'warm'), col, srgb('#C27258'))
    col = mix_rgb(N, L, attr(N, 'stub'), col, srgb('#7A5A44'))
    col = mix_rgb(N, L, attr(N, 'lip'), col, srgb('#A9604F'))
    col = mix_rgb(N, L, attr(N, 'mouth'), col, srgb('#3A1C18'))
    col = mix_rgb(N, L, attr(N, 'lash'), col, srgb('#1A0E08'))
    L.new(col, b.inputs['Base Color'])
    add_bump(N, L, b, 900, 0.06, distance=0.0004)
    return m


def mat_eye():
    m, nt, N, L, b = principled('Eye', srgb('#F2EEE8'), 0.25, **{'Coat Weight': 1.0, 'Coat Roughness': 0.02})
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    vn = N.new('ShaderNodeVectorMath')
    vn.operation = 'NORMALIZE'
    L.new(tc.outputs['Object'], vn.inputs[0])
    L.new(vn.outputs[0], sep.inputs[0])
    ramp = N.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.interpolation = 'LINEAR'
    cr.elements[0].position = 0.0
    cr.elements[0].color = srgb('#EDE7E0')
    cr.elements[1].position = 0.76
    cr.elements[1].color = srgb('#E6DDD4')
    for pos, col in ((0.79, '#2A170D'), (0.80, '#5A3420'), (0.90, '#7A4A2A'), (0.935, '#3A2214'), (0.945, '#050302'), (1.0, '#050302')):
        e = cr.elements.new(pos)
        e.color = srgb(col)
    L.new(sep.outputs['Y'], ramp.inputs['Fac'])
    L.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m


def mat_hair(name='Hair', col='#4A2E1C', rough=0.55):
    m, nt, N, L, b = principled(name, srgb(col), rough, **{'Specular IOR Level': 0.5, 'Anisotropic': 0.6})
    w = N.new('ShaderNodeTexWave')
    w.wave_type = 'BANDS'
    w.bands_direction = 'X'
    w.inputs['Scale'].default_value = 140
    w.inputs['Distortion'].default_value = 3
    w.inputs['Detail'].default_value = 6
    tc = N.new('ShaderNodeTexCoord')
    L.new(tc.outputs['Object'], w.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = srgb('#2A180D')
    ramp.color_ramp.elements[1].color = srgb(col)
    L.new(w.outputs['Fac'], ramp.inputs['Fac'])
    L.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.6
    bp.inputs['Distance'].default_value = 0.0006
    L.new(w.outputs['Fac'], bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_strands(name, melanin=0.82, red=0.55, rough=0.32):
    m = bpy.data.materials.new(name)
    nt, N, L = nodes(m)
    N.remove(N['Principled BSDF'])
    h = N.new('ShaderNodeBsdfHairPrincipled')
    h.parametrization = 'MELANIN'
    h.inputs['Melanin'].default_value = melanin
    h.inputs['Melanin Redness'].default_value = red
    h.inputs['Roughness'].default_value = rough
    h.inputs['Radial Roughness'].default_value = 0.35
    h.inputs['Coat'].default_value = 0.1
    h.inputs['Random Color'].default_value = 0.12
    h.inputs['Random Roughness'].default_value = 0.2
    L.new(h.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def add_hair(ob, mat, count, length, children, align, normal=1.0, root=0.00022, tip=0.00006, clump=0.0,
             rough=0.0002, rough_end=0.0, density_group=None, render_emitter=True, random=0.0, kink=0.0):
    ob.data.materials.append(mat)
    slot = len(ob.data.materials)
    ob.modifiers.new('hair', 'PARTICLE_SYSTEM')
    ps = ob.particle_systems[-1]
    st = ps.settings
    st.type = 'HAIR'
    st.use_advanced_hair = True
    st.count = count
    st.hair_length = length
    st.emit_from = 'FACE'
    st.use_emit_random = True
    st.use_even_distribution = True
    # advanced hair: strand length = |emission velocity|, so scale direction terms to the length
    al = np.asarray(align, float)
    mag = np.linalg.norm(al) + abs(normal)
    st.normal_factor = normal / mag * length
    st.object_align_factor = tuple(al / mag * length)
    st.factor_random = random
    st.render_step = 4
    st.display_step = 2
    st.child_type = 'INTERPOLATED' if children else 'NONE'
    st.rendered_child_count = children
    st.child_percent = max(1, children // 4)
    st.clump_factor = clump
    st.roughness_1 = rough
    st.roughness_endpoint = rough_end
    st.root_radius = root / 1.0
    st.tip_radius = tip / 1.0
    st.radius_scale = 1.0
    st.material_slot = mat.name
    ob.show_instancer_for_render = render_emitter
    if kink:
        st.kink = 'WAVE'
        st.kink_amplitude = kink
        st.kink_frequency = 3
    if density_group:
        ps.vertex_group_density = density_group
    return ps


def mat_beard():
    m, nt, N, L, b = principled('Beard', srgb('#5A3A26'), 0.8)
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 1400
    n.inputs['Detail'].default_value = 2
    tc = N.new('ShaderNodeTexCoord')
    L.new(tc.outputs['Object'], n.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = srgb('#2E1C12')
    ramp.color_ramp.elements[1].color = srgb('#6E4A32')
    L.new(n.outputs['Fac'], ramp.inputs['Fac'])
    L.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.9
    bp.inputs['Distance'].default_value = 0.0008
    L.new(n.outputs['Fac'], bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_fabric(name, col, rough=0.78, sheen=0.6, weave=2200, strength=0.25):
    m, nt, N, L, b = principled(name, srgb(col), rough, **{'Sheen Weight': sheen, 'Sheen Roughness': 0.4})
    b.inputs['Sheen Tint'].default_value = (1, 1, 1, 1)
    # knit weave: two crossed wave textures
    tc = N.new('ShaderNodeTexCoord')
    w1 = N.new('ShaderNodeTexWave')
    w1.inputs['Scale'].default_value = weave
    w1.bands_direction = 'Z'
    w2 = N.new('ShaderNodeTexWave')
    w2.inputs['Scale'].default_value = weave
    w2.bands_direction = 'X'
    for w in (w1, w2):
        L.new(tc.outputs['Object'], w.inputs['Vector'])
    mx = N.new('ShaderNodeMath')
    mx.operation = 'MULTIPLY'
    L.new(w1.outputs['Fac'], mx.inputs[0])
    L.new(w2.outputs['Fac'], mx.inputs[1])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = strength
    bp.inputs['Distance'].default_value = 0.0003
    L.new(mx.outputs[0], bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_simple(name, col, rough, metal=0.0, **kw):
    m, nt, N, L, b = principled(name, srgb(col), rough, **{'Metallic': metal}, **kw)
    return m


# ------------------------------------------------------------ geometry

def mesh_obj(name, v, f, mat, smooth_iters=2):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(f), 3, np.int32))
    me.update(calc_edges=True)
    me.validate()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if smooth_iters:
        md = ob.modifiers.new('smooth', 'SMOOTH')
        md.factor = 0.5
        md.iterations = smooth_iters
    return ob


def set_attr(ob, name, vals):
    a = ob.data.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', vals.astype(np.float32))


def field(prims, v):
    d = np.full(len(v), 1.0)
    for p in prims:
        d = np.minimum(d, p.eval(v[:, 0], v[:, 1], v[:, 2]))
    return d


def wrinkle_field(r):
    o, F = r.chest_o, r.Fch

    def fn(px, py, pz):
        z = (px - o[0]) * F[0, 2] + (py - o[1]) * F[1, 2] + (pz - o[2]) * F[2, 2]
        x = (px - o[0]) * F[0, 0] + (py - o[1]) * F[1, 0] + (pz - o[2]) * F[2, 0]
        low = np.clip((-z - 0.05) / 0.35, 0, 1)          # folds gather towards the waist
        w = (0.0016 * np.sin(x * 90 + np.sin(z * 23) * 2.0) * low
             + 0.0009 * np.sin(z * 140 + x * 30) * low
             + 0.0005 * np.sin(x * 47 - z * 61))
        return w
    return fn


def build_coach(pose, M, quality=1.0):
    t0 = time.time()
    r, fam = C.families(pose)
    objs = {}
    for name, spec in fam.items():
        h = spec['h'] / quality
        disp = wrinkle_field(spec['wrinkle']) if spec.get('wrinkle') is not None else None
        v, f = build(spec['prims'], h, clip=spec.get('clip'), displace=disp)
        if len(v) == 0:
            continue
        ob = mesh_obj(name, v, f, M.get(name) or (M['browL'] if name.startswith('brow') else M['skin']))
        objs[name] = (ob, v)
    # skin attributes
    ob, v = objs['skin']
    face = r.pose['face']
    o, Fh = r.head_o, r.Fh
    lips = [p for p in C.head(r, face) if p.kind == 'ell' and p.op == 'u'][-3:-1]
    dl = field(lips, v)
    set_attr(ob, 'lip', np.clip(1 - (dl + 0.0012) / 0.0025, 0, 1))
    mouth = [Prim('ell', c=p.p['c'], F=p.p['F'], r=np.asarray(p.p['r']) * (1.0, 1.0, 1.0)) for p in C.head(r, face)
             if p.kind == 'ell' and p.op == 's' and np.asarray(p.p['r'])[2] < 0.012 and np.asarray(p.p['r'])[0] < 0.007]
    dm = field(mouth, v)
    set_attr(ob, 'mouth', np.clip(1 - (dm - 0.0004) / 0.0016, 0, 1))
    loc = (v - o) @ Fh
    beard_zone = np.clip((-loc[:, 2] - 0.03) / 0.02, 0, 1) * np.clip((loc[:, 1] + 0.02) / 0.02, 0, 1) * (np.abs(loc[:, 0]) < 0.09)
    set_attr(ob, 'stub', 0.45 * beard_zone * (np.linalg.norm(loc, axis=1) < 0.16))
    ears = np.clip(1 - (np.abs(np.abs(loc[:, 0]) - 0.083) / 0.012), 0, 1) * (np.abs(loc[:, 2]) < 0.04) * (np.abs(loc[:, 1]) < 0.035)
    cheeks = np.exp(-(((np.abs(loc[:, 0]) - 0.042) / 0.018) ** 2 + ((loc[:, 1] - 0.08) / 0.03) ** 2 + ((loc[:, 2] + 0.025) / 0.018) ** 2))
    knuckle = np.zeros(len(v))
    set_attr(ob, 'warm', np.clip(0.5 * ears + 0.35 * cheeks + knuckle, 0, 1))
    # eyelash line: thin dark band at each lid edge
    lash = np.zeros(len(v))
    for s in (1, -1):
        for lid in C.eyelids(r, s, face):
            c, n = lid.p['c'], lid.p['n']
            rr = np.linalg.norm(v - c, axis=1)
            dp = (v - c) @ n
            fr = (v - c) @ Fh[:, 1]
            lash = np.maximum(lash, np.clip(1 - np.abs(dp) / 0.0012, 0, 1) * (np.abs(rr - lid.p['r']) < 0.004) * (fr > 0.003))
    set_attr(ob, 'lash', lash)
    if 'hair' in objs:
        hob = objs['hair'][0]
        add_hair(hob, M['strands'], 9000, 0.020, 24, (0, 0.55 * Fh[1, 1] * -1 + 0.0, 0.0) if False else tuple(-Fh[:, 1] * 0.55 + Fh[:, 2] * 0.15),
                 normal=0.45, root=0.00030, tip=0.00008, clump=0.35, rough=0.0012, rough_end=0.002, kink=0.0)
    if 'beard' in objs:
        bob, bv = objs['beard']
        # density fades towards the edges of the beard region
        cut = [p for p in C.beard(r, face) if p.op == 's']
        dc = np.full(len(bv), 1.0)
        for p in cut:
            dc = np.minimum(dc, p.eval(bv[:, 0], bv[:, 1], bv[:, 2]))
        w = np.clip(dc / 0.008, 0, 1) ** 1.3
        vg = bob.vertex_groups.new(name='dens')
        for val in np.unique(np.round(w, 2)):
            idx = np.nonzero(np.round(w, 2) == val)[0].tolist()
            if val > 0 and idx:
                vg.add(idx, float(val), 'REPLACE')
        add_hair(bob, M['beardstr'], 22000, 0.0045, 6, tuple(Fh[:, 2] * -0.6), normal=0.8, root=0.00016, tip=0.00005,
                 clump=0.0, rough=0.0006, density_group='dens', render_emitter=False, random=0.2)
        set_attr(ob, 'stub', np.zeros(len(v)))
    for nm, s in (('browL', 1), ('browR', -1)):
        if nm in objs:
            bo = objs[nm][0]
            add_hair(bo, M['browstr'], 1400, 0.0075, 4, tuple(Fh[:, 0] * s * 0.8 + Fh[:, 2] * 0.2), normal=0.3,
                     root=0.00020, tip=0.00005, clump=0.2, rough=0.0004, render_emitter=False)
    # eyes
    for s in (1, -1):
        c = C.eye_center(r, s)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=C.EYE_R, segments=48, ring_count=32, location=c)
        e = bpy.context.object
        e.name = f'eye{s}'
        bpy.ops.object.shade_smooth()
        lx, ly = face['look']
        g = Fh @ np.array([lx, 1.0, ly])
        g /= np.linalg.norm(g)
        up = Fh[:, 2]
        x = np.cross(g, up)
        x /= np.linalg.norm(x)
        z = np.cross(x, g)
        e.matrix_world = Matrix(((x[0], g[0], z[0], c[0]), (x[1], g[1], z[1], c[1]), (x[2], g[2], z[2], c[2]), (0, 0, 0, 1)))
        e.data.materials.append(M['eye'])
    print(f'coach built in {time.time() - t0:.1f}s', flush=True)
    return r, objs


def dumbbell(r, side, M, plate_r=0.072):
    a = r.arm[side]
    Fo, W = a['Fo'], a['W']
    lat, fwd, along = Fo[:, 0], Fo[:, 1], Fo[:, 2]
    c = W + along * 0.083 + fwd * 0.026
    axis = lat
    parts = []

    def cyl(name, r_, depth, off, mat, verts=64):
        bpy.ops.mesh.primitive_cylinder_add(radius=r_, depth=depth, vertices=verts, location=c + axis * off)
        ob = bpy.context.object
        ob.name = name
        z = Vector(axis)
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(z)
        bpy.ops.object.shade_smooth()
        bv = ob.modifiers.new('bevel', 'BEVEL')
        bv.width = min(0.004, depth * 0.2)
        bv.segments = 3
        ob.data.materials.append(mat)
        parts.append(ob)
        return ob

    cyl('db_handle', 0.0155, 0.20, 0.0, M['chrome'])
    for s in (1, -1):
        cyl('db_collar', 0.024, 0.012, s * 0.106, M['chrome'])
        cyl('db_plate', plate_r, 0.034, s * 0.130, M['rubber'], verts=6 if False else 64)
        cyl('db_ring', plate_r * 0.62, 0.036, s * 0.130, M['lime'])
        cyl('db_plate2', plate_r * 0.92, 0.024, s * 0.160, M['rubber'])
    return parts


def materials():
    return dict(
        skin=mat_skin(), legs=None, eye=mat_eye(), hair=mat_hair('Hair', '#3A2214', 0.7),
        browL=mat_hair('Brows', '#3E2616', 0.6), browR=None, beard=mat_beard(),
        strands=mat_strands('HairStrands', 0.85, 0.6, 0.30), beardstr=mat_strands('BeardStrands', 0.88, 0.55, 0.38),
        browstr=mat_strands('BrowStrands', 0.92, 0.5, 0.4),
        shirt=mat_fabric('Shirt', '#139A3A', 0.8, 0.55),
        trim=mat_fabric('Trim', '#A8E63A', 0.7, 0.5, strength=0.15),
        shorts=mat_fabric('Shorts', '#151719', 0.62, 0.8, weave=3000, strength=0.12),
        socks=mat_fabric('Socks', '#EDEDED', 0.9, 0.6, weave=2600),
        shoes=mat_simple('Shoes', '#F4F4F2', 0.45, **{'Coat Weight': 0.2}),
        soles=mat_simple('Soles', '#D9DCDF', 0.7),
        chrome=mat_simple('Chrome', '#D8DCE0', 0.22, 1.0),
        rubber=mat_simple('Rubber', '#16191C', 0.55),
        lime=mat_simple('Lime', '#9BE12C', 0.4),
    )


# ------------------------------------------------------------ stage

def look_at(cam, loc, target, roll=0.0):
    cam.location = loc
    d = Vector(target) - Vector(loc)
    q = d.to_track_quat('-Z', 'Y')
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = q


def stage(env='studio'):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('W')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = srgb('#0E1A26')
    bg.inputs['Strength'].default_value = 0.6
    # floor + cyclorama
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 4, 0))
    fl = bpy.context.object
    fm = mat_simple('Floor', '#0C151E', 0.45)
    fl.data.materials.append(fm)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 6, 8), rotation=(math.pi / 2, 0, 0))
    wall = bpy.context.object
    wm = mat_simple('Wall', '#1A2836', 0.8)
    wall.data.materials.append(wm)

    def area(name, loc, target, energy, size, color):
        bpy.ops.object.light_add(type='AREA', location=loc)
        L = bpy.context.object
        L.name = name
        L.data.energy = energy
        L.data.size = size
        L.data.color = color
        look_at(L, loc, target)
        return L

    area('key', (-2.2, -2.6, 2.6), (0, 0, 1.3), 650, 1.6, (1.0, 0.92, 0.82))
    area('fill', (2.6, -2.4, 1.5), (0, 0, 1.2), 160, 2.5, (0.80, 0.88, 1.0))
    area('rimL', (-1.8, 2.2, 2.4), (0, 0, 1.3), 700, 0.8, (0.85, 0.95, 1.0))
    area('rimR', (1.9, 2.0, 2.2), (0, 0, 1.3), 600, 0.8, (0.70, 1.0, 0.55))
    area('top', (0, 0.3, 4.0), (0, 0, 1.5), 120, 1.0, (1, 1, 1))


CAMS = {
    # name: (azimuth deg (0 = front), distance, camera height, target, vertical coverage m, focus, fstop)
    'full_front': (0, 6.0, 1.0, (0, 0, 0.93), 2.15, 'head', 8),
    'full_34': (-35, 6.0, 1.1, (0, 0, 0.93), 2.15, 'head', 8),
    'full_side': (-90, 6.0, 1.0, (0, 0, 0.93), 2.15, 'head', 8),
    'upper_34': (-30, 3.0, 1.55, (0.03, 0, 1.33), 1.05, 'head', 4),
    'face': (-25, 1.6, 1.72, 'head', 0.42, 'head', 2.8),
    'face_front': (0, 1.6, 1.70, 'head', 0.42, 'head', 2.8),
    'arm_close': (20, 1.6, 1.35, 'armL', 0.75, 'armL', 2.8),
}


def camera(name, r, res_scale=1.0):
    sc = bpy.context.scene
    az, dist, hz, tgt, cover, foc, fstop = CAMS[name]
    if tgt == 'head':
        tgt = r.head_o + np.array([0, 0, -0.02])
        hz = tgt[2] + 0.02
    elif tgt == 'armL':
        tgt = (r.arm[1]['E'] + r.arm[1]['S']) / 2
    tgt = np.asarray(tgt, float)
    a = math.radians(az)
    loc = (tgt[0] + dist * math.sin(a), tgt[1] - dist * math.cos(a), hz)
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    look_at(cam, loc, tuple(tgt))
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.sensor_height = 24
    cam.data.lens = 24 * dist / cover
    cam.data.dof.use_dof = True
    fp = r.head_o if foc == 'head' else r.arm[1]['E']
    cam.data.dof.focus_distance = float(np.linalg.norm(np.array(loc) - fp))
    cam.data.dof.aperture_fstop = fstop
    sc.camera = cam
    return cam


def render_setup(samples, res_scale, out):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 4
    sc.render.resolution_x = int(1080 * res_scale)
    sc.render.resolution_y = int(1920 * res_scale)
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    sc.view_settings.exposure = -0.35
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pose', default='stand')
    ap.add_argument('--cam', default='full_34')
    ap.add_argument('--out', required=True)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--res', type=float, default=1.0)
    ap.add_argument('--quality', type=float, default=1.0)
    ap.add_argument('--dumbbell', default='')
    ap.add_argument('--blend', default='')
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    a = ap.parse_args(argv)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = materials()
    pose = POSES[a.pose]
    r, objs = build_coach(pose, M, a.quality)
    for s in ([1] if a.dumbbell == 'L' else [-1] if a.dumbbell == 'R' else [1, -1] if a.dumbbell == 'both' else []):
        dumbbell(r, s, M)
    stage()
    camera(a.cam, r, a.res)
    render_setup(a.samples, a.res, a.out)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=a.blend)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'rendered {a.out} in {time.time() - t:.1f}s', flush=True)


if __name__ == '__main__':
    main()
