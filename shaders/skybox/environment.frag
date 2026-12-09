#version 450

layout(location = 0) in vec3 fragDirectionCoords;
layout(location = 0) out vec4 out_Color;

layout(set = 0, binding = 1) uniform sampler2D cubeSampler;

const vec2 invAtan = vec2(0.1591, 0.3183);

vec2
SampleEquirectangular(vec3 v) {
    vec3 direction = normalize(v);

    vec2 uv = vec2(atan(direction.z, direction.x), asin(direction.y));
    uv *= invAtan;
    uv += 0.5;
    return uv;
}

void
main() {
    vec2 uv = SampleEquirectangular(fragDirectionCoords);
    vec3 color = max(texture(cubeSampler, uv).rgb, vec3(0.0));
    color = color / (color + vec3(1.0));
    out_Color = vec4(color, 1.0);
}