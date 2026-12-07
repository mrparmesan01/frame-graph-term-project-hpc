#version 460

#extension GL_EXT_nonuniform_qualifier : require
#extension GL_EXT_buffer_reference : require
#extension GL_EXT_scalar_block_layout : require

layout(location = 0) in vec2 fragTexCoords;
layout(location = 0) out vec4 outColor;

layout(set = 0, binding = 0) uniform sampler2D textures[];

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

// Reconstruct world position from depth buffer (textures[2]) + inverse view-proj
vec3 reconstruct_world_pos(vec2 uv, float depth, SceneUniforms ubo) {
    vec4 clip = vec4(uv * 2.0 - 1.0, depth, 1.0);
    vec4 view_pos = inverse(ubo.proj) * clip;
    view_pos /= view_pos.w;
    vec4 world_pos = inverse(ubo.view) * view_pos;
    return world_pos.xyz;
}

vec3 calc_point_light_step1(point_light light, vec3 normal, vec3 frag_pos, vec3 view_dir, vec3 albedo) {
    vec3 light_pos = light.position.xyz;
    vec3 to_light = light_pos - frag_pos;
    float dist = max(length(to_light), 0.0001);
    vec3 L = to_light / dist;

    float denom = max(light.constant + light.linear * dist + light.quadratic * dist * dist, 0.0001);
    float atten = (light.attenuation > 0.0 ? light.attenuation : 1.0) / denom;

    float diff = max(dot(normal, L), 0.0);
    vec3 H = normalize(L + view_dir);
    float spec = pow(max(dot(normal, H), 0.0), 32.0);

    vec3 light_col = light.color.rgb * (light.color.a > 0.0 ? light.color.a : 1.0);
    vec3 diffuse_term = albedo * light_col * diff * atten;
    vec3 specular_term = light_col * spec * atten * 0.25;
    return diffuse_term + specular_term;
}

void main() {
    // outColor = vec4(1.0);

    // vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

    // vec3 albedo = texture(textures[nonuniformEXT(0)], uv).rgb;
    // vec3 normal_raw = texture(textures[nonuniformEXT(1)], uv).xyz;
    // vec3 N = normalize(normal_raw * 2.0 - 1.0);

    // vec3 total_light = albedo * 0.15;
    // PointLightsUniforms lights = push_const.lighting_addr;
    // int count = clamp(lights.num_lights, 0, max_point_lights);

    // for (int i = 0; i < count; ++i) {
    //     point_light pl = lights.point_lights[i];
    //     vec3 L = normalize(pl.position.xyz);
    //     float diff = max(dot(N, L), 0.0);
    //     float intensity = (pl.color.a > 0.0) ? pl.color.a : 1.0;
    //     total_light = total_light + (albedo * pl.color.rgb * intensity * diff);
    // }

    // outColor = vec4(total_light, 1.0);
    vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

    // Adjust indices (0, 1, 2) if your light_writes binds them in a different order
    vec3 albedo = texture(textures[nonuniformEXT(0)], uv).rgb;
    vec3 normal = normalize(texture(textures[nonuniformEXT(1)], uv).xyz * 2.0 - 1.0);
    float depth = texture(textures[nonuniformEXT(2)], uv).r;

    SceneUniforms ubo = push_const.scene_addr;
    vec3 world_pos = reconstruct_world_pos(uv, depth, ubo);
    vec3 view_dir = normalize(ubo.camera_pos.xyz - world_pos);

    PointLightsUniforms lights = push_const.lighting_addr;
    int count = clamp(lights.num_lights, 0, max_point_lights);

    vec3 accum = albedo * 0.1; // simple ambient floor for step 1
    for (int i = 0; i < count; ++i) {
        accum += calc_point_light_step1(lights.point_lights[i], normal, world_pos, view_dir, albedo);
    }

    outColor = vec4(accum, 1.0);
}