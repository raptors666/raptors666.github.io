"""Personnage .blend -> .glb (squelette, poids, animations). Usage : python export_perso.py <blend> <glb>"""
import bpy,sys
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); ao=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; anim='majordome' in sys.argv[1] or 'comte' in sys.argv[1]
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[2],export_format='GLB',export_image_format='NONE',use_selection=True,export_animations=anim,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_step=3,export_optimize_animation_size=True,export_skins=True,export_influence_nb=4,export_def_bones=False,export_yup=True)
