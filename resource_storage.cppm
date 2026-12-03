module;

#include <vulkan/vulkan.h>
#include <string_view>
#include <unordered_map>
#include <map>
#include <optional>

export module resource_storage;

import vk;
import types;


export {
/**
* @brief Stores GPU-transient resources such as images and buffers
* Performs resource look-ups via resource_id
*/
class resource_storage {
public:

    resource_storage() = delete;

    resource_storage(vk::device p_device, vk::physical_device p_physical) : m_device(p_device), m_physical(p_physical) {}

    ~resource_storage() = default;

    /**
     * @brief 
     * 
     * @param p_name 
     * @param p_width 
     * @param p_height 
     * @param p_format 
     * @param p_property_flags 
     * @param p_initial_layout
     * @return p_initial_layout is the specified initial state of this image
     *
     * Example Usage:
     * ```C++
     * storage.add_image("HDRI", 1024, 1024, surface.format.format, vk::memory_property::device_local_bit, vk::image_layout::color_attachment_bit);
     * ```
     * 
     */
    resource_id add_image(std::string_view p_name, uint32_t p_width, uint32_t p_height, vk::format p_format, vk::memory_property p_property_flags, vk::image_usage p_usage, enum vk::image_layout p_initial_layout=vk::image_layout::undefined, vk::image_aspect_flags p_aspect=vk::image_aspect_flags::color_bit) {
        resource_id id = m_current_resource_id++;

        VkFormat format = static_cast<VkFormat>(p_format);
        vk::image_params image_params = {
            .extent = { .width = p_width,
                        .height = p_height },
            .format = format,
            .memory_mask = m_physical.memory_properties(p_property_flags),
            .aspect = p_aspect,
            .usage = p_usage,
            .mip_levels = 1,
            .layer_count = 1,
        };

        m_resource_table[p_name] = id;
        m_images.try_emplace(id, m_device, image_params);
        
        // Setup the initial vk::image_layout for this image that we are creating
        m_resource_layouts.try_emplace(id, p_initial_layout);

        return id;
    }

    /**
     * @brief Adds a buffer to the 
     * 
     * 
     * @tparam T for specifying the sizeof(T) condition to retrieve size of bytes of the push constant data
     * @param p_name 
     * @return resource_id 
     * 
     * Example Usage:
     * ```C++
     * storage.add_buffer("PBR", vk::memory_property::device_local_bit | vk::memory_property::host_visible_bit, vk::buffer_usage::transfer_dst_bit);
     */
    template<typename T>
    resource_id add_buffer(std::string_view p_name, vk::memory_property p_property_flags, vk::buffer_usage p_usage) {
        resource_id id = m_current_resource_id++;

        vk::buffer_parameters buffer_params = {
            .memory_mask = m_physical.memory_properties(p_property_flags),
            .usage = p_usage | vk::buffer_usage::shader_device_address_bit,
            .allocate_flags = vk::memory_allocate_flags::device_address_bit_khr,
        };

        m_resource_table[p_name] = id;

        m_buffers.try_emplace(id, m_device, sizeof(T), buffer_params);
        
        return id;
    }

    template<size_t TSize>
    resource_id add_buffer(std::string_view p_name, vk::memory_property p_property_flags, vk::buffer_usage p_usage) {
        resource_id id = m_current_resource_id++;

        vk::buffer_parameters buffer_params = {
            .memory_mask = m_physical.memory_properties(p_property_flags),
            .usage = p_usage | vk::buffer_usage::shader_device_address_bit,
            .allocate_flags = vk::memory_allocate_flags::device_address_bit_khr,
        };

        m_resource_table[p_name] = id;

        m_buffers.try_emplace(id, m_device, TSize, buffer_params);
        
        return id;
    }

    /**
     * @brief Get the buffer object
     * 
     * Example Usage:
     * ```C++
     * auto opt = storage.get_buffer("PBR");
     ```
     * 
     * @param p_name 
     * @return std::optional<vk::buffer> 
     */
    std::optional<vk::dyn::buffer> get_buffer(std::string_view p_name) {

        resource_id id = -1;

        if(m_resource_table.contains(p_name)) {
            id = m_resource_table[p_name];
        }

        if(m_buffers.contains(id)) {
            return m_buffers[id];
        }

        return {};
    }

    std::optional<vk::sample_image> get_image(std::string_view p_name) {
        resource_id id = -1;
        if(m_resource_table.contains(p_name)) {
            id = m_resource_table[p_name];
        }

        if(m_images.contains(id)) {
            return m_images[id];
        }

        return {};
    }

    std::optional<vk::dyn::buffer> get_buffer(resource_id p_id) {
        if(m_buffers.contains(p_id)) {
            return m_buffers[p_id];
        }

        return std::nullopt;
    }

    std::optional<vk::sample_image> get_image(resource_id p_id) {
        if(m_images.contains(p_id)) {
            return m_images[p_id];
        }

        return std::nullopt;
    }

    [[nodiscard]] bool contains(std::string_view p_name) {
        return m_resource_table.contains(p_name);
    }


    /**
     * @brief Get the layout object
     * 
     * @param p_id 
     * @return vk::image_layout::undefined if the initial image layout was found registered within resource_storage.
     */
    [[nodiscard]] enum vk::image_layout get_layout(resource_id p_id) {
        if(m_resource_layouts.contains(p_id)) {
            return m_resource_layouts[p_id];
        }

        return vk::image_layout::undefined;
    }

    void destroy() {
        for(auto&[key, img] : m_images) {
            img.destruct();
        }

        for(auto&[key, buf] : m_buffers) {
            buf.reset();
        }
    }

private:
    vk::device m_device;
    vk::physical_device m_physical;

    resource_id m_current_resource_id=0;

    std::unordered_map<resource_id, vk::sample_image> m_images;

    std::unordered_map<resource_id, vk::dyn::buffer> m_buffers;

    // <name, resource_id> for looking up for specific resource to retrieve the specific resources.
    // Since this allows us to ensure that we have a singular lookup structure to access any of the resources this storage manages
    // whether those resources are represented as an image or buffer.
    std::unordered_map<std::string_view, resource_id> m_resource_table;

    std::unordered_map<resource_id, enum vk::image_layout> m_resource_layouts;
};
};