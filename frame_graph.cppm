module;

#include <GLFW/glfw3.h>
#include <vulkan/vulkan.h>

#include <functional>
#include <unordered_map>
#include <print>
#include <algorithm>
#include <cmath>
#include <span>
#include <variant>
#include <array>
#include <vector>
#include <string_view>
#include <queue>
#include <list>
#include <expected>
#include <ranges>
#include <variant>
#include <unordered_set>

export module frame_graph;

import vk;
import types;
import resource_storage;

export {
    inline vk::v2::pipeline_stage_flags operator|(
      vk::v2::pipeline_stage_flags p_lhs,
      vk::v2::pipeline_stage_flags p_rhs) {
        // Lets us truncate the underlying type of the enum (class) to allow
        // it to be bitwise OR'd
        using T = std::underlying_type_t<vk::v2::pipeline_stage_flags>;
        return static_cast<vk::v2::pipeline_stage_flags>(static_cast<T>(p_lhs) |
                                                         static_cast<T>(p_rhs));
    }

    inline vk::v2::access_flags operator|(vk::v2::access_flags p_lhs,
                                          vk::v2::access_flags p_rhs) {
        // Lets us truncate the underlying type of the enum (class) to allow
        // it to be bitwise OR'd
        using T = std::underlying_type_t<vk::v2::access_flags>;
        return static_cast<vk::v2::access_flags>(static_cast<T>(p_lhs) |
                                                 static_cast<T>(p_rhs));
    }

    // inline vk::image_aspect_flags operator|(vk::image_aspect_flags p_lhs,
    //                                  vk::image_aspect_flags p_rhs) {
    //     // Lets us truncate the underlying type of the enum (class) to allow
    //     // it to be bitwise OR'd
    //     using T = std::underlying_type_t<vk::image_aspect_flags>;
    //     return static_cast<vk::image_aspect_flags>(static_cast<T>(p_lhs) |
    //                                         static_cast<T>(p_rhs));
    // }
};

export {

    // Enum values to evaluate the use for description for that particular
    // resource
    enum class resource_usage : uint8_t {
        color_attachment_write,
        depth_stencil_write,
        depth_stencil_read,
        compute_shader_write,
        compure_shader_read,
        fragment_shader_sample,
        transfer_src,
        transfer_dst,
        present
    };

    // Parameters to evaluate how this particular resource is going to be
    // written
    struct resource_write {
        resource_id id;
        resource_usage usage;
    };

    struct resource_barrier {
        enum vk::image_layout layout = vk::image_layout::undefined;
        vk::v2::pipeline_stage_flags stage_flags =
          vk::v2::pipeline_stage_flags::top_of_pipe;
        vk::v2::access_flags access = vk::v2::access_flags::none;

        vk::v2::pipeline_stage_flags src_stage =
          vk::v2::pipeline_stage_flags::top_of_pipe;
        vk::v2::access_flags src_access = vk::v2::access_flags::none;
        bool is_write = false;
    };

    struct renderpass_node {
        std::string name = "";
        std::vector<uint32_t> writes; // renderpass writes to (->)
        std::vector<uint32_t> reads;  // renderpass stages to read from (<-)
        uint32_t indegree = 0;
    };

    struct pass_barrier {
        resource_id id;
        resource_barrier barrier;
    };

    class frame_graph {
    public:
        /**
         * @brief Creates a new pass node within the render graph and record the
         * read, write, and resource write dependencies.
         *
         *
         * @param p_name human-readable string identifier for debugging and
         * lookup.
         * @param p_reads represent incoming consumer inputs: resource the pass
         * will read, which were produced by an earlier pass (or start with an
         * initial layout) before the pass executes.
         * @param p_writes defines outgoing edges (producer inputs): resources
         * this pass modifies, establishing produer order for downstream
         * readers.
         * @param p_write_description describes the resource mapping for the
         * writes that helps to specify parameters to evaluate target layout,
         * pipeline stages and access flags to transition into.
         * @param p_callback is called via `frame_graph::execute` which takes in
         * the current command buffer and resource_storage.
         * @return pass_id which is the assigned ID for every new pass created
         * via the `emplace_pass` API.
         */
        pass_id emplace_pass(
          std::string_view p_name,
          std::span<resource_id> p_reads,
          std::span<resource_id> p_writes,
          std::span<const resource_write> p_write_description,
          std::span<const resource_write> p_read_descriptions,
          const std::function<void(vk::command_buffer&, resource_storage&)>&
            p_callback) {
            pass_id id = m_current_pass_id++;
            m_name_to_id_table[p_name] = id;
            pass_description desc = { p_name,
                                      id,
                                      { p_reads.data(), p_reads.size() },
                                      { p_writes.data(), p_writes.size() } };

            m_passes.emplace_back(desc);
            for (const auto& write_desc : p_write_description) {
                m_pass_write_usage[id][write_desc.id] = write_desc.usage;
            }

            for (const auto& read_desc : p_read_descriptions) {
                m_pass_read_usage[id][read_desc.id] = read_desc.usage;
            }
            m_execute_commands.emplace(id, p_callback);
            return id;
        }

        /**
         *
         * @brief Evaluates the pass dependencies and perform topological
         * sorting based on read/write edges to build the execution order.
         *
         */
        void compile() {
            std::println("Analyzing Dependencies!");

            m_sorted_pass_indices.reserve(m_passes.size());
            m_execution_order.reserve(m_passes.size());

            std::vector<std::unordered_set<pass_id>> adjacency_list(
              m_passes.size());
            std::unordered_map<resource_id, pass_id> resource_producer;
            std::vector<uint32_t> indegrees(m_passes.size());
            std::queue<uint32_t> zero_indegrees;

            for (const auto& pass : m_passes) {
                for (auto w : pass.writes) {
                    resource_producer[w] = pass.id;
                }
            }

            for (const auto& pass : m_passes) {
                for (auto r : pass.reads) {
                    if (resource_producer.contains(r)) {
                        pass_id producer = resource_producer[r];
                        if (producer != pass.id) {
                            adjacency_list[producer].insert(pass.id);
                        }
                    }
                }
            }

            for (size_t i = 0; i < m_passes.size(); i++) {
                for (const auto& succ : adjacency_list[i]) {
                    indegrees[succ]++;
                }
            }

            for (size_t i = 0; i < m_passes.size(); i++) {
                if (indegrees[i] == 0) {
                    zero_indegrees.push(i);
                }
            }

            while (!zero_indegrees.empty()) {
                pass_id current = zero_indegrees.front();
                zero_indegrees.pop();

                for (const auto& pass : m_passes) {
                    if (pass.id == current) {
                        m_sorted_pass_indices.push_back(current);
                        m_execution_order.push_back(pass);
                        break;
                    }
                }

                for (pass_id successor : adjacency_list[current]) {
                    if (--indegrees[successor] == 0) {
                        zero_indegrees.push(successor);
                    }
                }
            }

            if (m_execution_order.size() != m_passes.size()) {
                std::println("Render graph cycle detected!");
            }

            // TODO: Add this here rather then explicitly being called.
            // evaluate_barriers(p_storage);
        }

        /**
         * @brief Records pre-pass image layout and barrier synchronization into
         * the p_command (command buffer) for the specified render pass (via
         * p_pass).
         *
         * @param p_command is the recording command buffer receiving the
         * pipeline barrier dependencies
         * @param p_storage is the resource manager that contains the images and
         * buffers used by the render graph
         * @param p_pass is the specific pass, the pre-pass barriers are emitted
         * to.
         *
         */
        void dependencies_synchronization(vk::command_buffer p_command,
                                          resource_storage& p_storage,
                                          const pass_description& p_pass) {
            if (!m_prepass_barriers.contains(p_pass.id)) {
                return;
            }

            for (const auto& entry : m_prepass_barriers.at(p_pass.id)) {
                enum vk::image_layout prev_layout = vk::image_layout::undefined;

                if (m_last_emitted_layouts.contains(entry.id)) {
                    prev_layout = m_last_emitted_layouts.at(entry.id);
                }
                else {
                    prev_layout = p_storage.get_layout(entry.id);
                }

                if (prev_layout == entry.barrier.layout &&
                    !entry.barrier.is_write) {
                    continue;
                }

                vk::image_aspect_flags aspect_flags =
                  vk::image_aspect_flags::color_bit;
                if (entry.barrier.layout ==
                      vk::image_layout::depth_stencil_optimal ||
                    entry.barrier.layout ==
                      vk::image_layout::depth_stencil_read_only_optimal ||
                    prev_layout == vk::image_layout::depth_stencil_optimal ||
                    prev_layout ==
                      vk::image_layout::depth_stencil_read_only_optimal) {
                    aspect_flags = vk::image_aspect_flags::depth_bit |
                                   vk::image_aspect_flags::stencil_bit;
                }

                std::optional<vk::sample_image> image_opt =
                  p_storage.get_image(entry.id);
                if (!image_opt.has_value()) {
                    continue;
                }

                vk::v2::image_memory_barrier memory_barrier = {
                // .src_stage_mask  = vk::v2::pipeline_stage_flags::top_of_pipe,
                // .src_access_mask = vk::v2::access_flags{},
                .src_stage_mask = entry.barrier.src_stage,
                .src_access_mask = entry.barrier.src_access,
                .dst_stage_mask  = entry.barrier.stage_flags,
                .dst_access_mask = entry.barrier.access,
                .old_layout      = prev_layout,
                .new_layout      = entry.barrier.layout,
                .subresource_range = {
                    .aspect_mask = aspect_flags,
                    .level_count = 1,
                    .layer_count = 1,
                },
            };

                auto img = image_opt.value();
                img.pipeline_barriers(p_command,
                                      std::views::single(memory_barrier));
                m_last_emitted_layouts[entry.id] = entry.barrier.layout;
            }
        }

        /**
         * @brief Executes the execution order from the pass that have been
         * topologically ordered during the `frame_graph::compile()` call and
         * emitting the synchronization barriers before execution.
         *
         * @param p_command is the current command buffer to perform execution
         * on those pass's.
         * @param p_storage is the resource storage for managing all GPU
         * transient resources.
         */
        void execute(vk::command_buffer* p_command,
                     resource_storage& p_storage) {
            for (const auto& pass : m_execution_order) {

                dependencies_synchronization(*p_command, p_storage, pass);

                if (m_execute_commands.contains(pass.id)) {
                    m_execute_commands.at(pass.id)(*p_command, p_storage);
                }
            }
        }

        void print_dependencies() {
            std::println("Printing frame_graph dependencies!");

            for (const auto& renderpass : m_execution_order) {
                std::print("{} | ", renderpass.name);
            }

            std::println();
        }

        /**
         * @brief Evaluates the image transitions and write hazards across a
         * sorted pass and stores the pre-pass barriers.
         */
        void evaluate_barriers(resource_storage& p_storage) {
            m_prepass_barriers.clear();
            m_last_emitted_layouts.clear();

            std::unordered_map<resource_id, resource_barrier> track_barriers;

            auto seed_resource = [&](resource_id id) {
                if (track_barriers.contains(id)) {
                    return;
                }

                enum vk::image_layout layout = p_storage.get_layout(id);
                track_barriers.emplace(id, make_initial_layout(layout));
            };

            for (const auto& pass : m_passes) {
                for (const auto& read : pass.reads) {
                    seed_resource(read);
                }

                for (const auto& write : pass.writes) {
                    seed_resource(write);
                }
            }

            auto emit_transition = [&](const pass_description& pass,
                                       resource_id id,
                                       resource_usage usage) {
                if (!track_barriers.contains(id)) {
                    return;
                }

                resource_barrier& curr_barrier = track_barriers[id];
                const resource_barrier next_barrier =
                  make_barrier(usage); // next usage that specified for setting
                                       // up the barrier

                const bool layout_modified =
                  (curr_barrier.layout != next_barrier.layout);
                const bool hazard_occurrence =
                  (curr_barrier.is_write or next_barrier.is_write);

                if (!layout_modified and !hazard_occurrence) {
                    return;
                }

                resource_barrier barrier = next_barrier;
// #define OVERLAP_BARRIERS
#ifdef OVERLAP_BARRIERS
                barrier.src_stage =
                  vk::v2::pipeline_stage_flags::all_commands_bit;
                barrier.src_access = vk::v2::access_flags::memory_read_bit |
                                     vk::v2::access_flags::memory_write_bit;
                barrier.stage_flags =
                  vk::v2::pipeline_stage_flags::all_commands_bit;
                barrier.access = vk::v2::access_flags::memory_read_bit |
                                 vk::v2::access_flags::memory_write_bit;
#else
                barrier.src_stage =
                  hazard_occurrence ? curr_barrier.stage_flags
                                    : vk::v2::pipeline_stage_flags::top_of_pipe;
                barrier.src_access = curr_barrier.is_write
                                       ? curr_barrier.access
                                       : vk::v2::access_flags::none;
#endif

                // Equivalent to doing
                m_prepass_barriers[pass.id].push_back({
                  .id = id,
                  // .barrier = next_barrier,
                  .barrier = barrier,
                });

                // curr_barrier = next_barrier;
                curr_barrier = barrier;
            };

            for (uint32_t pass_idx : m_sorted_pass_indices) {
                const auto& pass = m_passes[pass_idx];

                for (const auto& read : pass.reads) {
                    resource_usage read_usage =
                      resource_usage::fragment_shader_sample;
                    if (m_pass_read_usage.contains(pass.id) and
                        m_pass_read_usage.at(pass.id).contains(read)) {
                        read_usage = m_pass_read_usage.at(pass.id).at(read);
                    }
                    emit_transition(pass, read, read_usage);
                }

                for (const auto& write : pass.writes) {
                    resource_usage write_usage =
                      resource_usage::color_attachment_write;

                    if (m_pass_write_usage.contains(pass.id) &&
                        m_pass_write_usage.at(pass.id).contains(write)) {
                        write_usage = m_pass_write_usage.at(pass.id).at(write);
                    }
                    emit_transition(pass, write, write_usage);
                }
            }
        }

    private:
        [[nodiscard]] constexpr resource_barrier make_initial_layout(
          enum vk::image_layout p_layout) const {
            using pipeline_stage_flags = vk::v2::pipeline_stage_flags;
            using access_flags = vk::v2::access_flags;

            switch (p_layout) {
                case vk::image_layout::shader_read_only_optimal:
                    return {
                        .layout = p_layout,
                        .stage_flags =
                          pipeline_stage_flags::fragment_shaders_bit,
                        .access = access_flags::shader_read_bit,
                        .src_stage = pipeline_stage_flags::top_of_pipe,
                        .src_access = access_flags::none,
                        .is_write = false,
                    };
                default:
                    return {
                        .layout = p_layout,
                        .stage_flags = pipeline_stage_flags::top_of_pipe,
                        .access = access_flags::none,
                        .src_stage = pipeline_stage_flags::top_of_pipe,
                        .src_access = access_flags::none,
                        .is_write = false,
                    };
            }
        }

        [[nodiscard]] constexpr resource_barrier make_barrier(
          resource_usage p_usage) const noexcept {
            using pipeline_stage_flags = vk::v2::pipeline_stage_flags;
            using access_flags = vk::v2::access_flags;

            switch (p_usage) {
                // Color attachments are written via color output
                case resource_usage::color_attachment_write:
                    return {
                        .layout = vk::image_layout::color_optimal,
                        .stage_flags =
                          pipeline_stage_flags::color_attachment_output,
                        .access = access_flags::color_attachment_write_bit,
                        .is_write = true,
                    };
                case resource_usage::depth_stencil_write:
                    // Depth/stencil writes can occur in earlier or later stages
                    return {
                        .layout = vk::image_layout::depth_stencil_optimal,
                        .stage_flags =
                          pipeline_stage_flags::early_fragment_shader_bit |
                          pipeline_stage_flags::late_fragment_tests_bit,
                        .access =
                          access_flags::depth_stencil_attachment_write_bit,
                        .is_write = true,
                    };
                case resource_usage::depth_stencil_read:
                    // Depth/stencil reads only happen in the earlier stages
                    return {
                        .layout =
                          vk::image_layout::depth_stencil_read_only_optimal,
                        .stage_flags =
                          pipeline_stage_flags::early_fragment_shader_bit,
                        .access =
                          access_flags::depth_stencil_attachment_read_bit,
                        .is_write = false,
                    };
                case resource_usage::fragment_shader_sample:
                    // Shader samplers occur in the fragment stages
                    return {
                        .layout = vk::image_layout::shader_read_only_optimal,
                        .stage_flags =
                          pipeline_stage_flags::fragment_shaders_bit,
                        .access = access_flags::shader_read_bit,
                        .is_write = false,
                    };
                case resource_usage::transfer_src:
                    // Blit/copy source reads
                    return {
                        .layout = vk::image_layout::transfer_src_optimal,
                        .stage_flags = pipeline_stage_flags::transfer_bit,
                        .access = access_flags::transfer_read_bit,
                        .is_write = false,
                    };
                case resource_usage::transfer_dst:
                    // Blit/copy destination writes
                    return {
                        .layout = vk::image_layout::transfer_dst_optimal,
                        .stage_flags = pipeline_stage_flags::transfer_bit,
                        .access = access_flags::transfer_write_bit,
                        .is_write = true,
                    };
                case resource_usage::present:
                    // Final layout required before presenting to the swapchain
                    return {
                        .layout = vk::image_layout::present_src_khr,
                        .stage_flags = pipeline_stage_flags::bottom_of_pipe,
                        .access = access_flags::none,
                        .is_write = true,
                    };
                default:
                    // Fallback to undefined/top-of-pipe flag
                    return {};
            }
        }

    private:
        pass_id m_current_pass_id = 0;
        std::unordered_map<std::string_view, pass_id> m_name_to_id_table;
        std::unordered_map<pass_id, resource_barrier> m_barrier_descriptions;
        std::unordered_map<
          pass_id,
          std::function<void(vk::command_buffer&, resource_storage&)>>
          m_execute_commands;
        std::vector<pass_description> m_passes;
        std::vector<pass_description> m_execution_order;

        std::vector<uint32_t> m_sorted_pass_indices;
        std::unordered_map<resource_id, resource_barrier>
          m_initial_barrier_states;
        std::unordered_map<pass_id, std::vector<pass_barrier>>
          m_prepass_barriers;

        std::unordered_map<pass_id,
                           std::unordered_map<resource_id, resource_usage>>
          m_pass_write_usage;
        std::unordered_map<pass_id,
                           std::unordered_map<resource_id, resource_usage>>
          m_pass_read_usage;
        std::unordered_map<resource_id, enum vk::image_layout>
          m_last_emitted_layouts;
    };
};