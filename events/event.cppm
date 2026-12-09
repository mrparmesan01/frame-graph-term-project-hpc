module;

#include <GLFW/glfw3.h>
#include <glm/glm.hpp>
#include <cstdint>

export module events;

export import :keyboard;
export import :mouse;

export {
    enum cursor_mode : uint32_t {
        normal = 0x00034001,
        hidden = 0x00034002,
        disabled = 0x00034003,
        captured = 0x00034004,
    };

    void set_cursor_mode(GLFWwindow* p_window, cursor_mode p_mode) {
        glfwSetInputMode(p_window, GLFW_CURSOR, static_cast<int>(p_mode));
    }

    bool is_key_pressed(GLFWwindow* p_window, int p_key) {

        auto state = glfwGetKey(p_window, static_cast<int32_t>(p_key));
        return (state == GLFW_PRESS);
    }

    bool is_key_released(GLFWwindow* p_window, int p_key) {

        auto state = glfwGetKey(p_window, static_cast<int32_t>(p_key));
        return (state == GLFW_RELEASE);
    }

    bool is_mouse_pressed(GLFWwindow* p_window, int p_mouse_code) {

        auto state =
          glfwGetMouseButton(p_window, static_cast<int32_t>(p_mouse_code));
        return (state == GLFW_PRESS);
    }

    bool is_mouse_released(GLFWwindow* p_window, int p_mouse_code) {

        auto state =
          glfwGetMouseButton(p_window, static_cast<int32_t>(p_mouse_code));
        return (state == GLFW_RELEASE);
    }

    glm::vec2 cursor_position(GLFWwindow* p_window) {

        double x_pos, y_pos;
        glfwGetCursorPos(p_window, &x_pos, &y_pos);

        return { x_pos, y_pos };
    }
};