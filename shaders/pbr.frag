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
    int spec_idx = max(fragSpecularIdx, 0);

    vec4 diffuse_texture = texture(textures[nonuniformEXT(diff_idx)], fragTexCoords);
    vec4 specular_texture = texture(textures[nonuniformEXT(spec_idx)], fragTexCoords);

    outAlbedo = vec4(fragColor.rgb * diffuse_texture.rgb * specular_texture.rgb, 1.0);

    vec3 n = normalize(fragNormals);
    outNormal = vec4(n * 0.5 + 0.5, 1.0);
}