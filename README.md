# Frame Graph

Custom Vulkan render/frame graph implementation developed initially for performance analysis in **CSC746 (High-Performance Computing)**.

## About this Project

Written in modern C++ using C++20 modules with the dependencies managed via **Conan**.

## Getting Started

Before building this project, review the [Getting Started guide](https://engine3d-dev.github.io/0.1/getting_started/).


## Build Instructions

Run the appropriate Conan commands for your target configuration:

For **Debug**:

```bash
conan build . -pr windowsx86_64 -b missing -s build_type=Debug
```

For **Release**:

```bash
conan build . -pr windowsx86_64 -b missing -s build_type=Release
```


## Case Study

Render graphs are core systems in modern rendering systems such as Blender and Houdini, where execution must stay frame-sensitive while minimizing redundant data movement and resource overhead.

This project investigates where GPU hardware bottlenecks arise during graph execution. By implementing this frame graph directly profiling with **NVidia NSight Graphics**, this study aims to pinpoint when and why stalls or scheduling overhead occur at the hardware level.

## How does Render Graphs work?

At a high level, each frame passes through 5 stages:

```
1.) Analyze Dependencies:  Logical analyzing of pass inputs, outputs, any additional usage dependencies.
2.) Build the DAG: Ordering passes and execution order for task execution.
3.) Barrier Synchronization: Instructions for performing pipeline barrers and resolving them during GPU execution.
4.) Generate GPU Commands: Recording command buffers for each scheduled pass.
5.) Execute commands on the GPU: Submitting recorded commands via GPU queue.
```

## Implementation

The implementation uses Vulkan to maintain a single graphics API across development machines on Windows and M-series architectures for Apple MacOS's.

## Performance Metrics for Hardware Profiling

One of the key metrics targeted for hardware profiling include:

* GPU Stalling & Synchronization: Evaluating how Vulkan pipeline barriers constrain execution -- waiting for prior dependencies to complete -- and measuring whether overly conservative or misplaced barriers cause GPU stalls.