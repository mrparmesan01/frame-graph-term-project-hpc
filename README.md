# Frame Graph

Custom Vulkan render/frame graph implementation developed initially for performance analysis in **CSC746 (High-Performance Computing)**.

<p align="center">
  <img width="775" height="623" alt="Screenshot 2026-12-11 025428" src="https://github.com/user-attachments/assets/459fd075-da31-4ac6-90d5-1fa2ad3b085c" />
</p>

## About this Project

Written in modern C++ using C++20 modules with the dependencies managed via **Conan**.

## Getting Started

Before building this project, review the [Getting Started guide](https://engine3d-dev.github.io/0.1/getting_started/).


## Windows Prerequisites

Installing C++ STL Headers using this installer:

```
winget install Microsoft.VisualStudio.2022.BuildTools --override "--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended -p --installWhileDownloading"
```

Installing Choco (if not on your system already):

> [!TIP]
> Installing `choco` should be in the powershell terminal in admin mode before running the following command.

```
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
```

Installing `git`, `python` with Choco

> [!TIP]
> After using `choco`, reopen the terminal again. When Choco prompts you to run all installations select the operation `enter all` to install successfully. 


```
choco install git python
```

Installing Conan

```
pip install conan
```

## Conan Setup

This section goes over how to setup Conan. This assumes you have done the previous steps to ensure Conan gets installed onto your system.

To setup the development environment and allow you to pull in dependencies used by this project.

Run the following command:

> [!NOTE]
> `atlas` is a custom command that is used by this project and another open-source project to automate setting up the development environment.

```
conan config install https://github.com/engine3d-dev/conan-config.git
conan atlas setup
```


## Build Instructions

Run the appropriate Conan commands for your target configuration:

> [!NOTE]
> `RelWithDebInnfo` builds in release with debug informatino
> `MinSizeRel` builds with in release for minimum executable size. 

For **Debug**:

```bash
conan build . -pr windows_x86_64 -b missing -s build_type=Debug
```

For **Release**:

```bash
conan build . -pr windows_x86_64 -b missing -s build_type=Release
```

## Running `plots.py`

To run the python script for creating the graph. Run the following commands.

Create the python virtualenvironment:

```
cd scripts
python3 -m venv venv
```

Install the script's dependencues using `requirements.txt`:

```
pip install -r requirements.txt
```

Run the python script:

```
python plots.py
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

<img width="1462" height="718" alt="Screenshot 2026-12-11 151641" src="https://github.com/user-attachments/assets/1deedd1f-7f20-48de-a707-178c1f373ad6" />


## Implementation

The implementation uses Vulkan to maintain a single graphics API across development machines on Windows and M-series architectures for Apple MacOS's.

## Performance Metrics for Hardware Profiling

One of the key metrics targeted for hardware profiling include:

* GPU Stalling & Synchronization: Evaluating how Vulkan pipeline barriers constrain execution -- waiting for prior dependencies to complete -- and measuring whether overly conservative or misplaced barriers cause GPU stalls.

## Results

This was my findings with this experiment with comparisons between overlapping and non-overlapping barriers. Pulled data from comparing both runs and analyzing within NSight Graphics to compare the two runtimes.

<img width="1616" height="696" alt="Screenshot 2026-12-11 151429" src="https://github.com/user-attachments/assets/66b87e72-73b7-45ae-b06c-087867e29717" />
