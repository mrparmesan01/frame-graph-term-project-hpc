// #version 460

// #extension GL_EXT_nonuniform_qualifier : require
// #extension GL_EXT_buffer_reference : require
// #extension GL_EXT_scalar_block_layout : require

// layout(location = 0) in vec2 fragTexCoords;
// // layout(location = 1) in flat int fragDiffuseIdx;
// // layout(location = 2) in flat int fragSpecularIdx;
// // layout(location = 3) in vec3 FragPos;

// layout(location = 0) out vec4 outColor;


// layout(set = 0, binding = 0) uniform sampler2D textures[];
// layout(set = 0, binding = 1) uniform sampler2D environment_map;

// struct point_light {
//     vec4 position;
//     vec4 color;
//     float attenuation;
//     float constant;
//     float linear;
//     float quadratic;

//     vec4 ambient;
//     vec4 diffuse;
//     vec4 specular;
// };

// layout(buffer_reference, scalar) buffer ObjectsTable {
//     mat4 models[];
// };

// layout(buffer_reference, scalar) buffer readonly SceneUniforms {
//     mat4 view;
//     mat4 proj;
//     vec4 camera_pos;
// };

// const int max_point_lights = 1000;
// layout(buffer_reference, scalar) buffer readonly PointLightsUniforms {
//     int num_lights;
//     int pad_0;
//     int pad_1;
//     int pad_2;
//     point_light point_lights[max_point_lights];
// };

// layout(push_constant) uniform Constants {
//     int diffuse_idx;
//     int specular_idx;
//     int matrix_index;
//     ObjectsTable models_addr;
//     SceneUniforms scene_addr;
//     PointLightsUniforms lighting_addr;
// } push_const;

// // // Reconstruct world position from depth buffer (textures[2]) + inverse view-proj
// vec3 reconstruct_world_pos(vec2 uv, float depth, SceneUniforms ubo) {
//     vec4 clip = vec4(uv * 2.0 - 1.0, depth, 1.0);
//     vec4 view_pos = inverse(ubo.proj) * clip;
//     view_pos /= view_pos.w;
//     vec4 world_pos = inverse(ubo.view) * view_pos;
//     return world_pos.xyz;
// }

// vec3 calc_point_light_step1(point_light light, vec3 normal, vec3 frag_pos, vec3 view_dir, vec3 albedo) {
//     vec3 light_pos = light.position.xyz;
//     vec3 to_light = light_pos - frag_pos;
//     float dist = max(length(to_light), 0.0001);
//     vec3 L = to_light / dist;

//     float denom = max(light.constant + light.linear * dist + light.quadratic * dist * dist, 0.0001);
//     float atten = (light.attenuation > 0.0 ? light.attenuation : 1.0) / denom;

//     float diff = max(dot(normal, L), 0.0);
//     vec3 H = normalize(L + view_dir);
//     float spec = pow(max(dot(normal, H), 0.0), 32.0);

//     vec3 light_col = light.color.rgb * (light.color.a > 0.0 ? light.color.a : 1.0);
//     vec3 diffuse_term = albedo * light_col * diff * atten;
//     vec3 specular_term = light_col * spec * atten * 0.25;
//     return diffuse_term + specular_term;
// }

// const vec2 invAtan = vec2(0.1591, 0.3183);
// vec2 SampleEquirectangular(vec3 v) {
//     vec3 direction = normalize(v);
//     vec2 uv = vec2(atan(direction.z, direction.x), asin(direction.y));
//     uv *= invAtan;
//     uv += 0.5;
//     return uv;
// }

// /*
// vec3 calc_point_light(point_light light, vec3 normal, vec3 fragPos, vec3 view_dir) {
//     vec3 light_pos = vec3(light.position);
//     vec3 dir_to_light = normalize(light_pos - fragPos);

//     float diff = max(dot(normal, dir_to_light), 0.0);

//     // float material_shininess = 1.0f;
//     float roughness = 0.5f;
//     float material_shininess = mix(128.0, 1.0, roughness);

//     vec3 reflect_dir = reflect(-dir_to_light, normal);

//     float spec = pow(max(dot(view_dir, reflect_dir), 0.0), material_shininess);

//     float dist = length(light_pos - fragPos);
//     float attenuation = light.attenuation / (light.constant + light.linear * dist + light.quadratic * pow(dist, 2));
//     attenuation = min(attenuation, 1.0);

//     vec3 ambient = light.ambient.rgb * vec3(texture(textures[nonuniformEXT(fragDiffuseIdx)], fragTexCoords));
//     vec3 diffuse = light.diffuse.rgb * diff * vec3(texture(textures[fragDiffuseIdx], fragTexCoords));
//     vec3 specular = light.specular.rgb * spec * vec3(texture(textures[fragSpecularIdx], fragTexCoords));

//     ambient *= attenuation;
//     diffuse *= attenuation;
//     specular *= attenuation;

//     return (ambient + diffuse + specular);
// }
// */

// vec3 calc_point_light_only(point_light light, vec3 frag_pos) {
//     vec3 to_light = light.position.xyz - frag_pos;
//     float dist = length(to_light);

//     float c = (light.constant > 0.0) ? light.constant : 1.0;
//     float lin = (light.linear > 0.0) ? light.linear : 0.09;
//     float quad = (light.quadratic > 0.0) ? light.quadratic : 0.032;
//     float base_atten = (light.attenuation > 0.0) ? light.attenuation : 1.0;

//     float denom = max(c + lin * dist + quad * dist * dist, 0.0001);
//     float atten = base_atten / denom;
//     float intensity = (light.color.a > 0.0) ? light.color.a : 1.0;

//     return light.color.rgb * intensity * atten;
// }


// const float PI = 3.14159265359;
// /*float DistributionGGX(vec3 N, vec3 H, float roughness) {
//     float a = roughness*roughness;
//     float a2 = a*a;
//     float NdotH = max(dot(N, H), 0.0);
//     float NdotH2 = NdotH*NdotH;

//     float nom   = a2;
//     float denom = (NdotH2 * (a2 - 1.0) + 1.0);
//     denom = PI * denom * denom;

//     return nom / denom;
// }

// float GeometrySchlickGGX(float NdotV, float roughness) {
//     float r = (roughness + 1.0);
//     float k = (r*r) / 8.0;

//     float nom   = NdotV;
//     float denom = NdotV * (1.0 - k) + k;

//     return nom / denom;
// }

// float GeometrySmith(vec3 N, vec3 V, vec3 L, float roughness) {
//     float NdotV = max(dot(N, V), 0.0);
//     float NdotL = max(dot(N, L), 0.0);
//     float ggx2 = GeometrySchlickGGX(NdotV, roughness);
//     float ggx1 = GeometrySchlickGGX(NdotL, roughness);

//     return ggx1 * ggx2;
// }

// vec3 fresnelSchlick(float cosTheta, vec3 F0) {
//     return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
// }
// */

// void main() {
//     // outColor = vec4(1.0);

//     // vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

//     // vec3 albedo = texture(textures[nonuniformEXT(0)], uv).rgb;
//     // vec3 normal_raw = texture(textures[nonuniformEXT(1)], uv).xyz;
//     // vec3 N = normalize(normal_raw * 2.0 - 1.0);

//     // vec3 total_light = albedo * 0.15;
//     // PointLightsUniforms lights = push_const.lighting_addr;
//     // int count = clamp(lights.num_lights, 0, max_point_lights);

//     // for (int i = 0; i < count; ++i) {
//     //     point_light pl = lights.point_lights[i];
//     //     vec3 L = normalize(pl.position.xyz);
//     //     float diff = max(dot(N, L), 0.0);
//     //     float intensity = (pl.color.a > 0.0) ? pl.color.a : 1.0;
//     //     total_light = total_light + (albedo *.color.rgb * intensity * diff);
//     // }

//     // outColor = vec4(total_light, 1.0);
//     vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

//     // Adjust indices (0, 1, 2) if your light_writes binds them in a different order
//     // vec3 albedo = texture(textures[nonuniformEXT(fragDiffuseIdx)], uv).rgb;
//     // vec3 normal = normalize(texture(textures[nonuniformEXT(fragSpecularIdx)], uv).xyz * 2.0 - 1.0);
//     // float depth = texture(textures[nonuniformEXT(2)], uv).r;
//     // vec2 uv = clamp(fragTexCoords, vec2(0.0), vec2(1.0));

//     float depth = texture(textures[nonuniformEXT(2)], uv).r;

//     SceneUniforms ubo = push_const.scene_addr;
//     vec3 world_pos = reconstruct_world_pos(uv, depth, ubo);
//     vec3 view_dir = normalize(ubo.camera_pos.xyz - world_pos);

//     PointLightsUniforms lights = push_const.lighting_addr;
//     int count = clamp(lights.num_lights, 0, max_point_lights);

//     // vec3 accum = albedo * 0.1; // simple ambient floor for step 1
//     vec3 accum = vec3(0.0);
//     for (int i = 0; i < count; ++i) {
//         // accum += calc_point_light_step1(lights.point_lights[i], normal, world_pos, view_dir, albedo);
//         accum += calc_point_light_only(lights.point_lights[i], world_pos);
//     }

//     outColor = vec4(accum, 1.0);
// }
// #version 460

// #extension GL_EXT_nonuniform_qualifier : require
// #extension GL_EXT_buffer_reference : require
// #extension GL_EXT_scalar_block_layout : require

// layout(location = 0) in vec2 fragTexCoords;
// layout(location = 0) out vec4 outColor;

// layout(set = 0, binding = 0) uniform sampler2D textures[];
// layout(set = 0, binding = 1) uniform sampler2D environment_map;

// struct point_light {
//     vec4 position;
//     vec4 color;
//     float attenuation;
//     float constant;
//     float linear;
//     float quadratic;

//     vec4 ambient;
//     vec4 diffuse;
//     vec4 specular;
// };

// layout(buffer_reference, scalar) buffer ObjectsTable {
//     mat4 models[];
// };

// layout(buffer_reference, scalar) buffer readonly SceneUniforms {
//     mat4 view;
//     mat4 proj;
//     vec4 camera_pos;
// };

// const int max_point_lights = 1000;
// layout(buffer_reference, scalar) buffer readonly PointLightsUniforms {
//     int num_lights;
//     int pad_0;
//     int pad_1;
//     int pad_2;
//     point_light point_lights[max_point_lights];
// };

// layout(push_constant) uniform Constants {
//     int diffuse_idx;
//     int specular_idx;
//     int matrix_index;
//     ObjectsTable models_addr;
//     SceneUniforms scene_addr;
//     PointLightsUniforms lighting_addr;
// } push_const;

// vec3 reconstruct_world_pos(vec2 uv, float depth, SceneUniforms ubo) {
//     vec2 clip_xy = vec2(uv.x * 2.0 - 1.0, (1.0 - uv.y) * 2.0 - 1.0);
//     vec4 clip = vec4(clip_xy, depth, 1.0);
//     vec4 view_pos = inverse(ubo.proj) * clip;
//     view_pos /= max(view_pos.w, 0.00001);
//     vec4 world_pos = inverse(ubo.view) * view_pos;
//     return world_pos.xyz;
// }

// // vec3 calc_point_light_diffuse_spec(point_light light, vec3 normal, vec3 frag_pos, vec3 view_dir, vec3 albedo) {
    
// //     vec3 to_light = light.position.xyz - frag_pos;
    
// //     float dist = length(to_light);
    
// //     if (dist <= 0.0001) {
// //         return vec3(0.0);
// //     }

// //     vec3 L = to_light / dist;
// //     vec3 H = normalize(L + view_dir);

// //     float c = (light.constant > 0.0) ? light.constant : 1.0;
// //     float lin = (light.linear > 0.0) ? light.linear : 0.09;
// //     float quad = (light.quadratic > 0.0) ? light.quadratic : 0.032;
// //     float base_atten = (light.attenuation > 0.0) ? light.attenuation : 1.0;
// //     float atten = base_atten / max(c + lin * dist + quad * dist * dist, 0.0001);

// //     float intensity = (light.color.a > 0.0) ? light.color.a : 1.0;
// //     vec3 radiance = light.color.rgb * intensity * atten;

// //     float NdotL = max(dot(normal, L), 0.0);
// //     float shininess = 32.0;
// //     float spec_strength = (NdotL > 0.0) ? pow(max(dot(normal, H), 0.0), shininess) : 0.0;

// //     vec3 diffuse = albedo * radiance * NdotL;
// //     vec3 specular = radiance * spec_strength * 0.35;

// //     return diffuse + specular;
// // }

// // void main() {
// //     vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

// //     float depth = texture(textures[nonuniformEXT(2)], uv).r;
// //     if (depth >= 0.9999) {
// //         outColor = vec4(0.0, 0.0, 0.0, 1.0);
// //         return;
// //     }

// //     // 0: GBuffer_albedo (diffuse color), 1: GBuffer_normals, 2: GBuffer_depth_stencil
// //     vec3 albedo = texture(textures[nonuniformEXT(0)], uv).rgb;
// //     vec3 normal_unorm = texture(textures[nonuniformEXT(1)], uv).xyz * 2.0 - 1.0;
// //     vec3 normal = (length(normal_unorm) > 0.0001) ? normalize(normal_unorm) : vec3(0.0, 0.0, 1.0);

// //     SceneUniforms ubo = push_const.scene_addr;
// //     vec3 world_pos = reconstruct_world_pos(uv, depth, ubo);
// //     vec3 view_dir = normalize(ubo.camera_pos.xyz - world_pos);

// //     PointLightsUniforms lights = push_const.lighting_addr;
// //     int count = clamp(lights.num_lights, 0, max_point_lights);

// //     // Small base diffuse fill so textured surfaces stay legible outside direct light cones
// //     vec3 accum = albedo * 0.08;
// //     for (int i = 0; i < count; ++i) {
// //         accum += calc_point_light_diffuse_spec(
// //             lights.point_lights[i],
// //             normal,
// //             world_pos,
// //             view_dir,
// //             albedo
// //         );
// //     }

// //     outColor = vec4(accum, 1.0);
// // }
// vec3 calc_point_light_diffuse_spec(
//     point_light light,
//     vec3 normal,
//     vec3 frag_pos,
//     vec3 view_dir,
//     vec3 albedo
// ) {
//     vec3 to_light = light.position.xyz - frag_pos;
//     float dist = length(to_light);
//     if (dist <= 0.0001) {
//         return vec3(0.0);
//     }

//     vec3 L = to_light / dist;
//     vec3 H = normalize(L + view_dir);

//     float c = (light.constant > 0.0) ? light.constant : 1.0;
//     float lin = (light.linear > 0.0) ? light.linear : 0.09;
//     float quad = (light.quadratic > 0.0) ? light.quadratic : 0.032;
//     float base_atten = (light.attenuation > 0.0) ? light.attenuation : 1.0;
//     float atten = base_atten / max(c + lin * dist + quad * dist * dist, 0.0001);

//     float intensity = (light.color.a > 0.0) ? light.color.a : 1.0;
//     // Boost radiance to compensate for albedo absorption and NdotL falloff
//     vec3 radiance = light.color.rgb * intensity * atten * 2.5;

//     float NdotL = max(dot(normal, L), 0.0);
//     float shininess = 24.0;
//     float spec_strength = (NdotL > 0.0) ? pow(max(dot(normal, H), 0.0), shininess) : 0.0;

//     vec3 diffuse = albedo * radiance * NdotL;
//     vec3 specular = radiance * spec_strength * 0.75;

//     return diffuse + specular;
// }

// vec3 get_world_ray_dir(vec2 uv, SceneUniforms ubo) {
//     vec2 ndc = uv * 2.0 - 1.0;
//     vec4 clip = vec4(ndc.x, -ndc.y, 1.0, 1.0);
//     vec4 view_pos = inverse(ubo.proj) * clip;
//     view_pos /= max(view_pos.w, 0.00001);
//     vec3 world_dir = (inverse(ubo.view) * vec4(view_pos.xyz, 0.0)).xyz;
//     return normalize(world_dir);
// }
// const vec2 invAtan = vec2(0.1591, 0.3183);
// vec2 SampleEquirectangular(vec3 v) {
//     vec3 direction = normalize(v);
//     vec2 uv = vec2(atan(direction.z, direction.x), asin(direction.y));
//     uv *= invAtan;
//     uv += 0.5;
//     return uv;
// }

// void main() {
//     vec2 uv = vec2(fragTexCoords.x, 1.0 - fragTexCoords.y);

//     float depth = texture(textures[nonuniformEXT(2)], uv).r;
//     // if (depth >= 0.9999) {
//     //     outColor = vec4(0.0, 0.0, 0.0, 1.0);
//     //     return;
//     // }
//     SceneUniforms ubo = push_const.scene_addr;
//     if (depth >= 0.9999) {
//         vec3 ray_dir = get_world_ray_dir(uv, ubo);
//         vec2 env_uv = SampleEquirectangular(ray_dir);
//         vec3 hdr_bg = textureLod(environment_map, env_uv, 0.0).rgb;
//         hdr_bg = hdr_bg / (hdr_bg + vec3(1.0));
//         hdr_bg = pow(hdr_bg, vec3(1.0 / 2.2));
//         outColor = vec4(hdr_bg, 1.0);
//         return;
//     }

//     vec3 albedo = texture(textures[nonuniformEXT(0)], uv).rgb;
//     vec3 normal_unorm = texture(textures[nonuniformEXT(1)], uv).xyz * 2.0 - 1.0;
//     vec3 normal = (length(normal_unorm) > 0.0001) ? normalize(normal_unorm) : vec3(0.0, 0.0, 1.0);

//     vec3 world_pos = reconstruct_world_pos(uv, depth, ubo);
//     vec3 view_dir = normalize(ubo.camera_pos.xyz - world_pos);

//     PointLightsUniforms lights = push_const.lighting_addr;
//     int count = clamp(lights.num_lights, 0, max_point_lights);

//     vec3 accum = albedo * 0.2;
//     for (int i = 0; i < count; ++i) {
//         accum += calc_point_light_diffuse_spec(
//             lights.point_lights[i],
//             normal,
//             world_pos,
//             view_dir,
//             albedo
//         );
//     }

//     outColor = vec4(accum, 1.0);
// }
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