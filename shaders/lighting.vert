#version 450

#extension GL_EXT_nonuniform_qualifier : require
#extension GL_EXT_buffer_reference : require
#extension GL_EXT_scalar_block_layout : require

layout(location = 0) out vec2 fragTexCoords;

struct point_light {
    vec4 position;
    vec4 color;
    float attenuation;
    float constant;
    float linear;
    float quadratic;

    vec4 ambient;
    vec4 diffuse;
    vec4 specular;
};

layout(buffer_reference, scalar) buffer ObjectsTable {
    mat4 models[];
};

layout(buffer_reference, scalar) buffer readonly SceneUniforms {
    mat4 view;
    mat4 proj;
    vec4 camera_pos;
};

const int max_point_lights = 1000;
layout(buffer_reference, scalar) buffer readonly PointLightsUniforms {
    int num_lights;
    int pad_0;
    int pad_1;
    int pad_2;
    point_light point_lights[max_point_lights];
};

layout(push_constant) uniform Constants {
    int diffuse_idx;
    int specular_idx;
    int matrix_index;
    ObjectsTable models_addr;
    SceneUniforms scene_addr;
    PointLightsUniforms lighting_addr;
} push_const;

void main() {
    vec2 pos = vec2(
        float((gl_VertexIndex & 1) << 2) - 1.0,
        float((gl_VertexIndex & 2) << 1) - 1.0
    );

    fragTexCoords = pos * 0.5 + 0.5;
    // fragTexCoords = vec2(pos.x * 0.5 + 0.5, 0.5 - pos.y * 0.5);
    gl_Position = vec4(pos, 0.0, 1.0);
}
