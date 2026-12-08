#version 460

#extension GL_EXT_nonuniform_qualifier : require
#extension GL_EXT_buffer_reference : require
#extension GL_EXT_scalar_block_layout : require

layout(location = 0) in vec2 fragTexCoords;
layout(location = 0) out vec4 outColor;

layout(set = 0, binding = 0) uniform sampler2D textures[];
layout(set = 0, binding = 1) uniform sampler2D environment_map;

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
    int pad_0; // 4
    int pad_1; // 8
    int pad_2; // 12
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

vec3 reconstruct_world_pos(vec2 uv, float depth, SceneUniforms ubo) {
    vec2 ndc_xy = uv * 2.0 - 1.0;
    vec4 clip = vec4(ndc_xy, depth, 1.0);
    vec4 view_pos = inverse(ubo.proj) * clip;
    view_pos /= max(abs(view_pos.w), 0.00001);
    vec4 world_pos = inverse(ubo.view) * view_pos;
    return world_pos.xyz;
}

vec3 calc_point_light_diffuse_spec(
    point_light light,
    vec3 normal,
    vec3 frag_pos,
    vec3 view_dir,
    vec3 albedo
) {
    vec3 to_light = light.position.xyz - frag_pos;
    float dist = length(to_light);
    if (dist <= 0.0001) {
        return vec3(0.0);
    }

    vec3 L = to_light / dist;
    vec3 H = normalize(L + view_dir);

    float c = (light.constant > 0.0) ? light.constant : 1.0;
    float lin = (light.linear > 0.0) ? light.linear : 0.09;
    float quad = (light.quadratic > 0.0) ? light.quadratic : 0.032;
    float base_atten = (light.attenuation > 0.0) ? light.attenuation : 1.0;
    float atten = base_atten / max(c + lin * dist + quad * dist * dist, 0.0001);

    float intensity = (light.color.a > 0.0) ? light.color.a : 1.0;
    vec3 radiance = light.color.rgb * intensity * atten * 2.5;

    float NdotL = max(dot(normal, L), 0.0);
    float shininess = 24.0;
    float spec_strength = (NdotL > 0.0) ? pow(max(dot(normal, H), 0.0), shininess) : 0.0;

    vec3 diffuse = albedo * radiance * NdotL;
    vec3 specular = radiance * spec_strength * 0.75;

    return diffuse + specular;
}

void main() {
    vec2 uv = clamp(fragTexCoords, vec2(0.0), vec2(1.0));
    vec3 env_bg = textureLod(environment_map, uv, 0.0).rgb;

    float depth = textureLod(textures[nonuniformEXT(2)], uv, 0.0).r;
    float bg_mask = smoothstep(0.99985, 0.99999, depth);
    if (bg_mask >= 0.999) {
        outColor = vec4(env_bg, 1.0);
        return;
    }

    vec3 albedo = textureLod(textures[nonuniformEXT(0)], uv, 0.0).rgb;
    vec3 normal_unorm = textureLod(textures[nonuniformEXT(1)], uv, 0.0).xyz * 2.0 - 1.0;
    float n_len = length(normal_unorm);
    vec3 normal = (n_len > 0.0001) ? (normal_unorm / n_len) : vec3(0.0, 0.0, 1.0);

    SceneUniforms ubo = push_const.scene_addr;
    vec3 world_pos = reconstruct_world_pos(uv, depth, ubo);
    vec3 view_dir = normalize(ubo.camera_pos.xyz - world_pos);

    PointLightsUniforms lights = push_const.lighting_addr;
    int count = clamp(lights.num_lights, 0, max_point_lights);

    vec3 accum = albedo * 0.2;
    for (int i = 0; i < count; ++i) {
        accum += calc_point_light_diffuse_spec(
            lights.point_lights[i],
            normal,
            world_pos,
            view_dir,
            albedo
        );
    }

    vec3 lit = mix(accum, env_bg, bg_mask);
    outColor = vec4(lit, 1.0);
}