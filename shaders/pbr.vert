#version 450

#extension GL_EXT_nonuniform_qualifier : require
#extension GL_EXT_buffer_reference : require
#extension GL_EXT_scalar_block_layout : require

layout(location = 0) in vec3 inPosition;
layout(location = 1) in vec3 inColor;
layout(location = 2) in vec2 inTexCoords;
layout(location = 3) in vec3 inNormals;

layout(location = 0) out vec3 fragColor;
layout(location = 1) out vec2 fragTexCoords;
layout(location = 2) out vec3 fragNormals;
layout(location = 3) out vec3 FragPos;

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
    SceneUniforms scene_ubo = push_const.scene_ubo_address;
    ObjectsTable objects = push_const.models_addr;

    mat4 model_mat = objects.models[push_const.model_matrix_id];
    vec4 world_position = model_mat * vec4(inPosition, 1.0);
    gl_Position = scene_ubo.proj * scene_ubo.view * world_position;
    fragColor = inColor;
    fragTexCoords = inTexCoords;
    fragNormals = normalize(mat3(transpose(inverse(model_mat))) * inNormals);
    FragPos = world_position.xyz;
}