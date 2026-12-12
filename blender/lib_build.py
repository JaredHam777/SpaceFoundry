"""Shared helpers for building Orbital Foundry assets inside Blender.

The Blender MCP server runs code without a full 3D-viewport context, so this
module avoids bpy.ops for geometry where possible and composes everything into a
single bmesh per object. That keeps the builds headless-safe.
"""
import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


# --- scene / materials ------------------------------------------------------

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def new_material(name, color, metallic=0.0, roughness=0.5, emission=None,
                 emission_strength=3.0, ior=1.45, alpha=1.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 1.0:
        mat.blend_method = "BLEND"
    if emission is not None:
        for key in ("Emission Color", "Emission"):
            if key in bsdf.inputs:
                bsdf.inputs[key].default_value = (*emission, 1.0)
                break
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# --- primitive bmesh factories ---------------------------------------------

def bm_icosphere(radius, subdivisions=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    return bm


def bm_uvsphere(radius, segments=24, rings=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    return bm


def bm_box(size):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size)
    return bm


def bm_cyl(radius1, radius2, depth, segments=24, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segments,
                          radius1=radius1, radius2=radius2, depth=depth)
    return bm


def bm_torus(major, minor, major_seg=32, minor_seg=12):
    bm = bmesh.new()
    for i in range(major_seg):
        a = (i / major_seg) * math.tau
        center = Vector((math.cos(a) * major, math.sin(a) * major, 0.0))
        tangent = Vector((-math.sin(a), math.cos(a), 0.0))
        for j in range(minor_seg):
            b = (j / minor_seg) * math.tau
            radial = Vector((math.cos(a), math.sin(a), 0.0)) * (math.cos(b) * minor)
            axis = Vector((0, 0, math.sin(b) * minor))
            bm.verts.new(center + radial + axis)
    bm.verts.ensure_lookup_table()
    for i in range(major_seg):
        for j in range(minor_seg):
            a0 = i * minor_seg + j
            a1 = i * minor_seg + (j + 1) % minor_seg
            b1 = ((i + 1) % major_seg) * minor_seg + (j + 1) % minor_seg
            b0 = ((i + 1) % major_seg) * minor_seg + j
            bm.faces.new((bm.verts[a0], bm.verts[a1], bm.verts[b1], bm.verts[b0]))
    bm.normal_update()
    return bm


def panel_inset(bm, faces=None, thickness=0.03, depth=0.012):
    if faces is None:
        faces = list(bm.faces)
    bmesh.ops.inset_individual(bm, faces=faces, thickness=thickness,
                               depth=depth, use_even_offset=True)
    return bm


def bevel(bm, width=0.012, segments=2, edges=None, profile=0.7):
    """Bevel edges for crisp hard-surface highlights."""
    if edges is None:
        edges = list(bm.edges)
    verts = list(bm.verts)
    bmesh.ops.bevel(bm, geom=verts + edges, offset=width, offset_type="OFFSET",
                    segments=segments, profile=profile, affect="EDGES",
                    clamp_overlap=True, miter_outer="SHARP")
    return bm


def split_sharp(bm, angle=math.radians(22.5)):
    """Split edges whose faces meet beyond the angle, then smooth everything.

    This reproduces Blender's auto-smooth look as baked geometry, which keeps the
    result correct in three.js without a custom-normals extension.
    """
    bm.normal_update()
    bm.edges.ensure_lookup_table()
    sharp = [e for e in bm.edges
             if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > angle]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    bm.normal_update()
    return bm


# --- composition ------------------------------------------------------------

class Builder:
    """Accumulates transformed sub-meshes into one bmesh, tracking materials."""

    def __init__(self):
        self.bm = bmesh.new()
        self.materials = []
        self._index = {}

    def _mat_index(self, material):
        if material is None:
            return 0
        if material.name not in self._index:
            self._index[material.name] = len(self.materials)
            self.materials.append(material)
        return self._index[material.name]

    def add(self, sub_bm, material=None, location=(0, 0, 0), rotation=(0, 0, 0),
            scale=(1, 1, 1)):
        mat = (Matrix.Translation(Vector(location))
               @ Euler(rotation, "XYZ").to_matrix().to_4x4()
               @ Matrix.Diagonal(Vector(scale).to_4d()))
        sub_bm.transform(mat)
        tmp = bpy.data.meshes.new("_tmp")
        sub_bm.to_mesh(tmp)
        sub_bm.free()
        before = len(self.bm.faces)
        self.bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        self.bm.faces.ensure_lookup_table()
        mi = self._mat_index(material)
        for f in self.bm.faces[before:]:
            f.material_index = mi
        return self

    def finalize(self, name, smooth=True, bevel=0.0, weld=1e-4):
        if weld:
            bmesh.ops.remove_doubles(self.bm, verts=list(self.bm.verts), dist=weld)
        split_sharp(self.bm)
        self.bm.normal_update()
        me = bpy.data.meshes.new(name + "Mesh")
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.materials:
            me.materials.append(m)
        me.validate()
        for poly in me.polygons:
            poly.use_smooth = smooth
        obj = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(obj)
        return obj


def export_glb(path, objects=None):
    bpy.ops.object.select_all(action="DESELECT")
    if objects:
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
    try:
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", use_selection=bool(objects),
            export_apply=True, export_yup=True,
        )
    except RuntimeError:
        # Some builds reject certain kwargs; retry minimal.
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=bool(objects))
    return path

