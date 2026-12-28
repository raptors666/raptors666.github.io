"""Portrait 'a l'huile' d'un personnage. Usage : python portraits.py <blend> <png>"""
import bpy,sys,math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); s=bpy.context.scene; ao=[o for o in s.objects if o.type=='ARMATURE'][0]; h=1.05 if 'comte' in sys.argv[1] else 1
b=ao.pose.bones['head']; b.rotation_mode='XYZ'; b.rotation_euler=(-.08,.28,.05)
for m in bpy.data.materials:
    if m.name.startswith('yeux'): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.1
w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.013,.007,1); s.world=w
for p,e,c,z in(((-1.2,-1.5,2.5),42,(1,.72,.42),.5),((1.6,.4,1.9),14,(.45,.55,.9),.6)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.color=c; l.size=z; o=bpy.data.objects.new('l',l); o.location=p; o.rotation_euler=(Vector((0,0,1.55))-Vector(p)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o)
bpy.ops.mesh.primitive_plane_add(size=6,location=(0,.9,1.5),rotation=(math.pi/2,0,0)); q=bpy.context.object; m=bpy.data.materials.new('f'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.10,.06,.03,1); q.data.materials.append(m)
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co; c.lens=62; p=Vector((.25,-1.55*h,1.62)); co.location=p; co.rotation_euler=(Vector((0,0,1.56+.05*(h>1)))-p).to_track_quat('-Z','Y').to_euler()
r=s.render; r.engine='CYCLES'; r.threads_mode='FIXED'; r.threads=1; s.cycles.samples=48; s.cycles.use_denoising=False; r.resolution_x=r.resolution_y=512; r.filepath=sys.argv[2]; s.view_settings.view_transform='Standard'; bpy.ops.render.render(write_still=True)
