#version 450

#extension GL_EXT_nonuniform_qualifier : require
#extension GL_EXT_buffer_reference : require
#extension GL_EXT_scalar_block_layout : require

layout(location = 0) in vec3 fragColor;
layout(location = 1) in vec2 fragTexCoords;
layout(location = 2) in vec3 fragNormals;
layout(location = 3) in vec3 FragPos;

layout(location = 0) out vec4 outAlbedo;
layout(location = 1) out vec4 outNormal;

layout(set = 0, binding = 1) uniform sampler2D textures[];


layout(buffer_reference, std140) buffer readonly UniformBufferObject {
    mat4 model;
    mat4 view;
    mat4 proj;
};

layout(buffer_reference, scalar) buffer readonly SceneUniforms {
    mat4 view;
    mat4 proj;
    vec4 camera_position;
};

layout(buffer_reference, scalar) buffer ObjectsTable {
    mat4 models[];
};

struct Material {
    int diffuse_idx;
    int specular_idx;
    // int normal_index;
    // int roughness_index;
};

layout(buffer_reference, scalar) buffer MaterialsTable {
    Material materials[];
};

layout(push_constant) uniform Constants {
    SceneUniforms scene_ubo_address;
    ObjectsTable models_addr;
    MaterialsTable material_addr;
    int material_index;
    int model_matrix_id;
} push_const;

void main() {
    Material material = push_const.material_addr.materials[push_const.material_index];
    int diff_idx = material.diffuse_idx;
    int spec_idx = material.specular_idx;
    // int norm_idx = material.normal_index;
    // int rough_idx = material.roughness_index;

    vec4 diffuse_texture = texture(textures[nonuniformEXT(diff_idx)], fragTexCoords);
    vec4 specular_texture = texture(textures[nonuniformEXT(spec_idx)], fragTexCoords);
    // vec4 normal_texture = texture(textures[nonuniformEXT(norm_idx)], fragTexCoords);
    // vec4 roughness_texture = texture(textures[nonuniformEXT(rough_idx)], fragTexCoords);

    vec3 texture_output = diffuse_texture.rgb * specular_texture.rgb;
    outAlbedo = vec4(fragColor.rgb * texture_output, 1.0);

    vec3 n = normalize(fragNormals);
    outNormal = vec4(n * 0.5 + 0.5, 1.0);
}