module;

#include <vulkan/vulkan.h>
#include <string>
#include <string_view>
#include <optional>
#include <unordered_map>
#include <span>
#include <ranges>

export module pipeline_storage;

import vk;

export {

    class pipeline_storage {
    public:
        pipeline_storage(vk::device p_device, vk::physical_device p_physical) : m_device(&p_device), m_physical(&p_physical) {}

        template<size_t size_bytes>
        void emplace_pipeline(const std::string& p_name, std::span<uint32_t> p_color, VkFormat p_suface_format, VkFormat p_depth_stencil, std::span<vk::shader_source> p_sources, const vk::vertex_attribute& p_vertex_attributes, const vk::descriptor_layout& p_layout) {

            // std::unordered_map<std::string, vk::pipeline> m_pipelines;
            // std::unordered_map<std::string, vk::shader_resource> m_shader_resources;
            // std::unordered_map<std::string, vk::descriptor_resource> m_descriptors_lookup;
            // vk::shader_resource_info shader_info = {
            //     .sources = p_sources,
            // };
            // auto[shader_it, inserted] = m_shader_resources.emplace(*m_device, shader_info);
            // shader_it->second.vertex_attributes(p_vertex_attributes);

            // auto[dsec_iter, temp] = m_descriptors_lookup.emplace(*m_device, p_layout, vk::descriptor_layout_flags::update_after_bind_pool);
            vk::shader_resource_info shader_info = {
                .sources = p_sources,
            };
            auto [shader_it, inserted] = m_shader_resources.try_emplace(p_name, *m_device, shader_info);
            shader_it->second.vertex_attributes(std::views::single(p_vertex_attributes));

            auto [dsec_iter, temp] = m_descriptors_lookup.try_emplace(
                p_name, *m_device, p_layout, vk::descriptor_layout_flags::update_after_bind_pool);

            std::array<vk::color_blend_attachment_state, 1> color_blend_attachments = {
                vk::color_blend_attachment_state{},
            };

            std::array<vk::dynamic_state, 2> dynamic_states = {
                vk::dynamic_state::viewport, vk::dynamic_state::scissor
            };

            // uint32_t format = static_cast<uint32_t>(surface_properties.format.format);
            uint32_t format = static_cast<uint32_t>(p_suface_format);
            uint32_t vertex_mask = static_cast<uint32_t>(vk::shader_stage::vertex);
            uint32_t fragment_mask = static_cast<uint32_t>(vk::shader_stage::fragment);
            uint32_t stage_mask = vertex_mask | fragment_mask;
            vk::shader_stage stage = static_cast<vk::shader_stage>(stage_mask);
            vk::push_constant_range range = {
                .stage = stage,
                .offset = 0,
                .range = size_bytes,
            };

            VkDescriptorSetLayout layout = dsec_iter->second.layout();
            vk::pipeline_params pipeline_config = {
                .use_render_pipeline = true,
                .color_attachment_formats = p_color,
                .depth_format = static_cast<uint32_t>(p_depth_stencil),
                .stencil_format = static_cast<uint32_t>(p_depth_stencil),
                .renderpass = nullptr,
                .shader_modules = shader_it->second.handles(),
                .vertex_attributes = shader_it->second.vertex_attributes(),
                .vertex_bind_attributes = shader_it->second.vertex_bind_attributes(),
                .descriptor_layouts = std::span<VkDescriptorSetLayout>(&layout, 1),
                .color_blend = {
                    .attachments = color_blend_attachments,
                },
                .depth_stencil_enabled = true,
                .dynamic_states = dynamic_states,
                .push_constants = std::views::single(range),
            };

            m_pipelines.try_emplace(p_name, *m_device, pipeline_config);
        }

        void update(const std::string& p_name, std::span<vk::write_image_descriptor> p_write_images) {
            m_descriptors_lookup[p_name].update({}, p_write_images);
        }

        void bind(vk::command_buffer p_current, const std::string& p_name) {
            VkDescriptorSet set = m_descriptors_lookup[p_name];
            p_current.bind_descriptors(
            // main_graphics_pipeline_opt->layout(
            m_pipelines[p_name].layout(),
            VK_PIPELINE_BIND_POINT_GRAPHICS,
            std::views::single(static_cast<VkDescriptorSet>(set)));
        }

        std::optional<vk::pipeline> get(const std::string& p_name) {
            if(!m_pipelines.contains(p_name)) {
                return std::nullopt;
            }

            return m_pipelines[p_name];
        }

        VkPipelineLayout get_layout(const std::string& p_name) {
            auto pipeline_opt = get(p_name);

            if(pipeline_opt) {
                return pipeline_opt->layout();
            }

            return nullptr;
        }

        void destruct() {
            for(auto&[name, shader] : m_shader_resources) {
                shader.destruct();
            }

            for(auto&[name, pipeline] : m_pipelines) {
                pipeline.destruct();
            }

            for(auto&[name, descriptor] : m_descriptors_lookup) {
                descriptor.destruct();
            }
        }

    private:
        vk::device* m_device;
        vk::physical_device* m_physical;
        std::unordered_map<std::string, vk::pipeline> m_pipelines;
        std::unordered_map<std::string, vk::shader_resource> m_shader_resources;
        std::unordered_map<std::string, vk::descriptor_resource> m_descriptors_lookup;
    };

};