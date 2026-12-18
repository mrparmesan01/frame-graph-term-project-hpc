module;

#include <cstdint>
#include <array>
#include <vector>
#include <span>
#define GLM_ENABLE_EXPERIMENTAL
#include <glm/glm.hpp>
#include <glm/gtx/quaternion.hpp>
#include <string>

export module uniform_types;

import math;

export {

    struct global_uniform {
        glm::mat4 model;
        glm::mat4 view;
        glm::mat4 proj;
    };

    struct push_constant_data {
        uint64_t scene_ubo_addr = 0;
        uint64_t model_matrices_addr = 0;
        uint64_t material_addr = 0;
        uint32_t material_index = 0;
        uint32_t matrix_index = 0;
    };

    struct material {
        uint32_t diffuse_index = 0;
        uint32_t specular_index = 0;
        // uint32_t normal_index = 0;
        // uint32_t roughness_index = 0;
    };

    struct material_table {
        std::vector<material> materials;

        material_table(uint64_t p_initial_capacity=10'000) {
            materials.reserve(p_initial_capacity);
        }

        void reserve(uint64_t p_capacity) {
            materials.reserve(p_capacity);
        }

    };

    struct light_push_data {
        uint32_t diffuse_index = 0;
        uint32_t specular_index = 0;
        uint32_t matrix_index;
        uint64_t matrices_addr = 0;
        uint64_t scene_addr = 0;
        uint64_t lighting_addr = 0;
    };

    struct scene_ubo {
        glm::mat4 view = glm::mat4(1.f);
        glm::mat4 proj = glm::mat4(1.f);
        glm::vec4 camera_pos = glm::vec4(1.f);
    };

    struct matrix_model_ubo {
        std::span<glm::mat4> model_matrices;
    };

    // 0 = defaults to white texture
    struct gpu_material {
        uint32_t diffuse_idx = 0;
        uint32_t specular_idx = 0;
        uint32_t normals_idx = 0;
    };

    // scene object ubo
    struct transform {
        glm::highp_vec3 position;
        glm::highp_vec3 scale;
        glm::highp_vec3 rotation;
        glm::highp_vec4 quaternion{ 0.f, 0, 0, 1 };

        void set_rotation(const glm::highp_vec3& p_value) {
            rotation = p_value;
            quaternion = from_quat(rotation);
        }
    };

    // Uniforms for point lights
    struct point_light_ubo {
        glm::vec4 position; // provided by transform struct btw
        glm::vec4 color = glm::vec4(1.f);
        float attenuation = 1.f;
        float constant = 1.f;
        float linear = 1.f;
        float quadratic = 1.f;

        glm::vec4 ambient{ 1.f };
        glm::vec4 diffuse{ 1.f };
        glm::vec4 specular{ 1.f };
    };

    struct scene_lighting {
        alignas(16) uint32_t num_lights = 0;
        alignas(16) std::array<point_light_ubo, 1000> point_lights{};
    };

    // Scene/Camera Components

    struct mesh_source {
        std::string model_path = "";
        std::string albedo_path = "";
        std::string diffuse_path = "";
        std::string specular_path = "";
        std::string normal_path = "";
        std::string roughness_path = "";
        bool flip = false;
    };

    struct perspective_camera {
        glm::vec2 plane{ 0.f };
        bool is_active = false;
        float field_of_view = glm::radians(45.f);
    };

    struct editor {};

    struct projection_view {
        glm::mat4 projection{ 1.f };
        glm::mat4 view{ 1.f };
    };

    // Drawing metadata for batch rendering
    struct gpu_draw_info {
        uint32_t model_matrix_index = 0;
        uint32_t diffuse_idx = 0;
        uint32_t specular_idx = 0;
        uint32_t pad = 0;
    };
};