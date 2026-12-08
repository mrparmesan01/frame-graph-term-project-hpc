#version 450

layout(location = 0) in vec3 fragDirectionCoords;
layout(location = 0) out vec4 out_Color;

layout(set = 0, binding = 1) uniform sampler2D cubeSampler;

const vec2 invAtan = vec2(0.15915494, 0.31830989);

vec2 SampleEquirectangular(vec3 v) {
    vec3 direction = normalize(v);
    float y = clamp(direction.y, -1.0, 1.0);
    vec2 uv = vec2(atan(direction.z, direction.x), asin(y));
    uv *= invAtan;
    uv += 0.5;
    uv.y = 1.0 - uv.y;
    return uv;
}

void main() {
    vec2 uv = SampleEquirectangular(fragDirectionCoords);
    vec3 color = textureLod(cubeSampler, uv, 0.0).rgb;

    color = max(color, vec3(0.0));
    color = color / (color + vec3(1.0));
    color = pow(color, vec3(1.0 / 2.2));

    out_Color = vec4(color, 1.0);
}