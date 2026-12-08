// #version 450

// #extension GL_EXT_nonuniform_qualifier : require
// #extension GL_EXT_buffer_reference : require
// #extension GL_EXT_scalar_block_layout : require

// layout(location = 0) in vec3 fragColor;
// layout(location = 1) in vec2 fragTexCoords;
// layout(location = 2) in vec3 fragNormals;
// layout(location = 3) in flat int fragDiffuseIdx;
// layout(location = 4) in flat int fragSpecularIdx;
// layout(location = 5) in vec3 FragPos;

// layout(location = 0) out vec4 outAlbedo;
// layout(location = 1) out vec4 outNormal;

// layout(set = 0, binding = 1) uniform sampler2D textures[];
// layout(set = 0, binding = 2) uniform sampler2D environment_map;


// layout(buffer_reference, scalar) buffer readonly SceneUniforms {
//     mat4 view;
//     mat4 proj;
//     vec4 camera_pos;
// };

// layout(buffer_reference, scalar) buffer ObjectsTable {
//     mat4 model[];
// };

// layout(push_constant) uniform Constants {
//     int diffuse_idx;
//     int specular_idx;
//     int model_matrix_id;
//     SceneUniforms global_ubo;
//     ObjectsTable objects;
// } push_const;

// const vec2 invAtan = vec2(0.1591, 0.3183);
// vec2 SampleEquirectangular(vec3 v) {
//     vec3 direction = normalize(v);
//     vec2 uv = vec2(atan(direction.z, direction.x), asin(direction.y));
//     uv *= invAtan;
//     uv += 0.5;
//     return uv;
// }

// void main() {
//     SceneUniforms ubo = push_const.global_ubo;
    
//     vec4 diffuse_texture = texture(textures[nonuniformEXT(fragDiffuseIdx)], fragTexCoords);
//     vec4 specular_texture = texture(textures[nonuniformEXT(fragSpecularIdx)], fragTexCoords);

//     vec3 total_texture = diffuse_texture.rgb * specular_texture.rgb;

//     outAlbedo = vec4(fragColor.rgb * total_texture, 1.0);
//     vec3 n = normalize(fragNormals) * 0.5 + 0.5;
//     outNormal = vec4(n, 1.0);
// }

// #version 450

// #extension GL_EXT_nonuniform_qualifier : require

// layout(location = 0) in vec3 fragColor;
// layout(location = 1) in vec2 fragTexCoords;
// layout(location = 2) in vec3 fragNormals;
// layout(location = 3) in flat int fragDiffuseIdx;
// layout(location = 4) in flat int fragSpecularIdx;
// layout(location = 5) in vec3 FragPos;

// layout(location = 0) out vec4 outAlbedo;
// layout(location = 1) out vec4 outNormal;

// layout(set = 0, binding = 1) uniform sampler2D textures[];

// void main() {
//     int diff_idx = max(fragDiffuseIdx, 0);
//     vec4 diffuse_texture = texture(textures[nonuniformEXT(diff_idx)], fragTexCoords);

//     outAlbedo = vec4(fragColor.rgb * diffuse_texture.rgb, 1.0);

//     vec3 n = normalize(fragNormals);
//     outNormal = vec4(n * 0.5 + 0.5, 1.0);
// }
#version 450

#extension GL_EXT_nonuniform_qualifier : require

layout(location = 0) in vec3 fragColor;
layout(location = 1) in vec2 fragTexCoords;
layout(location = 2) in vec3 fragNormals;
layout(location = 3) in flat int fragDiffuseIdx;
layout(location = 4) in flat int fragSpecularIdx;
layout(location = 5) in vec3 FragPos;

layout(location = 0) out vec4 outAlbedo;
layout(location = 1) out vec4 outNormal;

layout(set = 0, binding = 1) uniform sampler2D textures[];

void main() {
    int diff_idx = max(fragDiffuseIdx, 0);
    vec4 diffuse_texture = texture(textures[nonuniformEXT(diff_idx)], fragTexCoords);

    outAlbedo = vec4(fragColor.rgb * diffuse_texture.rgb, 1.0);

    vec3 n = normalize(fragNormals);
    outNormal = vec4(n * 0.5 + 0.5, 1.0);
}