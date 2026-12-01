window.researchPaperData = {
  "code-harness": {
    title: "Code as Agent Harness",
    venue: "arXiv 2026",
    topics: ["Agent Harness", "Tool Use", "Context Engineering"],
    insights: {
      "agent-harness": "Code gives agents compositional tools, persistent state, and verifiable execution.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2605.18747" },
      { label: "GitHub", url: "https://github.com/YennNing/Awesome-Code-as-Agent-Harness-Papers" },
      { label: "Project", url: "https://code-as-harness.github.io/code-as-harness-webpage/" },
    ],
  },
  recontext: {
    title: "ReContext: Recursive Evidence Replay as LLM Harness for Long-Context Reasoning",
    venue: "EMNLP 2026 Findings",
    topics: ["Long-Context Reasoning", "Agent Harness", "Evidence Replay"],
    insights: {
      "agent-harness": "Recursive evidence replay improves long-context reasoning without retraining.",
      "context-grounding": "Recursive replay turns long-context grounding into an iterative evidence-seeking process.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2026.findings-emnlp.1255.pdf" },
      { label: "GitHub", url: "https://github.com/Yanjun-Zhao/ReContext" },
    ],
  },
  "agentic-reasoning": {
    title: "A Survey of Agentic Reasoning for Large Language Models: Towards Recursively Self-Improving and Collective Agents",
    venue: "TMLR 2026",
    topics: ["Agentic Reasoning", "Planning", "Self-Improvement"],
    insights: {
      "agentic-reasoning": "Agentic reasoning combines planning, tools, memory, and feedback.",
      "self-improving-agents": "Feedback and memory turn static reasoning into continual improvement.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2601.12538" },
      { label: "GitHub", url: "https://github.com/weitianxin/Awesome-Agentic-Reasoning" },
      { label: "Hugging Face", url: "https://huggingface.co/papers/2601.12538" },
    ],
  },
  "pro-memory": {
    title: "Prospective Memory for Proactive LLM Agents",
    venue: "arXiv 2026",
    topics: ["Proactive Agents", "Prospective Memory", "Intention Tracking"],
    insights: {
      "agentic-reasoning": "Remembering the right intention is not enough; agents must also judge when a new cue makes it actionable.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2611.05731" },
    ],
  },
  splice: {
    title: "Agentic Knowledge-Model Co-Evolution via Consistency Regularization",
    venue: "arXiv 2026",
    topics: ["Self-Improving Agents", "Knowledge Evolution", "Consistency Regularization"],
    insights: {
      "self-improving-agents": "Utility gains and their consistency across different analyses of the same experience guide both knowledge updates and model training.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2610.30790" },
    ],
  },
  "mem-gallery": {
    title: "Mem-Gallery: Benchmarking Multimodal Long-Term Conversational Memory for MLLM Agents",
    venue: "ACL 2026 Main",
    topics: ["MLLM Agents", "Long-Term Memory", "Benchmarking"],
    insights: {
      "self-improving-agents": "Multimodal memory lets agents retain and reason over evolving conversations.",
      "data-optimization": "Curated multi-session image-text conversations expose how memory systems should retain, update, and organize data.",
      "reasoning-reliability": "Reliable multimodal agents must retrieve the right historical visual and textual evidence, not merely store it.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2026.acl-long.1892.pdf" },
      { label: "GitHub", url: "https://github.com/YuanchenBei/Mem-Gallery" },
      { label: "Dataset", url: "https://huggingface.co/datasets/Ethan-Bei/Mem-Gallery" },
    ],
  },
  selfelicit: {
    title: "SelfElicit: Your Language Model Secretly Knows Where Is the Relevant Evidence",
    venue: "ACL 2025 Main",
    topics: ["Long-Context QA", "Evidence Grounding", "Interpretability"],
    insights: {
      "agentic-reasoning": "Self-guided evidence highlighting improves grounded reasoning without extra training.",
      "context-grounding": "A model's own internal signals can identify relevant evidence that standard long-context processing overlooks.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2025.acl-long.448.pdf" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/SelfElicit" },
    ],
  },
  "seeing-not-believing": {
    title: "Seeing but Not Believing: Probing the Disconnect Between Visual Attention and Answer Correctness in VLMs",
    venue: "ICLR 2026",
    topics: ["VLM Reliability", "Visual Grounding", "Attention"],
    insights: {
      "data-interpretability": "Layer-wise attention reveals when VLMs see the right evidence but fail to use it.",
      "reasoning-reliability": "Visual attention can look plausible while the answer is wrong, so attention alone is not a reliable grounding signal.",
    },
    links: [
      { label: "PDF", url: "https://proceedings.iclr.cc/paper_files/paper/2026/file/76818d8d85e05e45ce3a16a8468619d1-Paper-Conference.pdf" },
    ],
  },
  moralise: {
    title: "MORALISE: A Structured Benchmark for Moral Alignment in Visual Language Models",
    venue: "ICML 2026",
    topics: ["VLM Alignment", "Moral Reasoning", "Benchmarking"],
    insights: {
      "fairness-alignment": "Expert-curated moral scenarios expose alignment failures across visual and textual cues.",
      "reasoning-reliability": "Structured visual moral scenarios expose alignment failures hidden by aggregate benchmark scores.",
    },
    links: [
      { label: "PDF", url: "https://openreview.net/pdf?id=il6P7EHU1w" },
      { label: "Dataset", url: "https://huggingface.co/datasets/Frontier-AI-Research/MORALISE" },
    ],
  },
  "moral-backbone": {
    title: "Do VLMs Have a Moral Backbone? A Study on the Fragile Morality of Vision-Language Models",
    venue: "ACL 2026 Findings",
    topics: ["VLM Alignment", "Moral Reasoning", "Robustness"],
    insights: {
      "fairness-alignment": "VLM moral judgments can shift under superficial context changes, revealing brittle alignment.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2026.findings-acl.2079.pdf" },
    ],
  },
  "reward-diversity": {
    title: "Not All Voices Are Rewarded Equally: Probing and Repairing Reward Models across Human Diversity",
    venue: "EMNLP 2025 Findings",
    topics: ["Reward Models", "Human Diversity", "Fairness"],
    insights: {
      "fairness-alignment": "Aggregate reward quality can hide systematic preference gaps across demographic and value groups.",
      "rare-case-generalization": "Demographically skewed preference data leaves minority groups underrepresented in reward-model alignment.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2025.findings-emnlp.183.pdf" },
      { label: "GitHub", url: "https://github.com/Violet24K/FaRM" },
    ],
  },
  aim: {
    title: "AIM: Attributing, Interpreting, Mitigating Data Unfairness",
    venue: "KDD 2024",
    topics: ["Data Attribution", "Fairness", "Mitigation"],
    insights: {
      "data-interpretability": "Sample-level attribution reveals which training data creates unfair outcomes and why.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2406.08819" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/AIM" },
    ],
  },
  mesa: {
    title: "MESA: Boost Ensemble Imbalanced Learning with Meta-Sampler",
    venue: "NeurIPS 2020",
    topics: ["Class Imbalance", "Meta-Sampling", "Ensembles"],
    insights: {
      "data-optimization": "Sampling should adapt to the current ensemble state instead of following a fixed balancing rule.",
      "rare-case-generalization": "Adaptive sampling helps ensembles learn minority cases without discarding useful majority data.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2010.08830" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/mesa" },
    ],
  },
  "self-paced-ensemble": {
    title: "Self-Paced Ensemble for Highly Imbalanced Massive Data Classification",
    venue: "ICDE 2020",
    topics: ["Class Imbalance", "Self-Paced Learning", "Ensembles"],
    insights: {
      "data-optimization": "Self-paced undersampling preserves informative majority examples while balancing each ensemble learner.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/1909.03500" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/self-paced-ensemble" },
    ],
  },
  climb: {
    title: "CLIMB: Class-Imbalanced Learning Benchmark on Tabular Data",
    venue: "NeurIPS 2025",
    topics: ["Class Imbalance", "Tabular Learning", "Benchmarking"],
    insights: {
      "data-interpretability": "Controlled data regimes reveal how imbalance type and severity shape model behavior.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2505.17451" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/imbalanced-ensemble" },
      { label: "Docs", url: "https://imbalanced-ensemble.readthedocs.io" },
      { label: "PyPI", url: "https://pypi.org/project/imbalanced-ensemble/" },
    ],
  },
  matcha: {
    title: "Matcha: Mitigating Graph Structure Shifts with Test-Time Adaptation",
    venue: "ICLR 2025",
    topics: ["Graph Learning", "Test-Time Adaptation", "Structure Shift"],
    insights: {
      "graph-learning": "Graph robustness improves when adaptation explicitly targets structural shift at inference time.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2410.06976" },
      { label: "GitHub", url: "https://github.com/baowenxuan/Matcha" },
    ],
  },
  bat: {
    title: "Class-Imbalanced Graph Learning without Class Rebalancing",
    venue: "ICML 2024",
    topics: ["Graph Learning", "Class Imbalance", "Generalization"],
    insights: {
      "rare-case-generalization": "Topology-aware augmentation improves minority classes without relying on class rebalancing.",
    },
    links: [
      { label: "PDF", url: "https://raw.githubusercontent.com/mlresearch/v235/main/assets/liu24ay/liu24ay.pdf" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/BAT" },
    ],
  },
  adafuse: {
    title: "AdaFuse: Adaptive Ensemble Decoding for Large Language Models",
    venue: "ACL 2026 Main",
    topics: ["LLM Ensembles", "Adaptive Decoding", "Model Fusion"],
    insights: {
      "model-fusion": "The best model varies across inputs and decoding steps, so adaptive fusion outperforms a fixed ensemble.",
    },
    links: [
      { label: "PDF", url: "https://aclanthology.org/2026.acl-long.1974.pdf" },
      { label: "GitHub", url: "https://github.com/CCM0111/AdaFuse" },
    ],
  },
  remix: {
    title: "Reinforcement Routing for Mixtures of LoRAs in Parameter-Efficient LLM Finetuning",
    venue: "COLM 2026",
    topics: ["LoRA Routing", "Reinforcement Learning", "Model Fusion"],
    insights: {
      "model-fusion": "Task feedback can route modular adapters more effectively than merging every specialist uniformly.",
    },
    links: [
      { label: "PDF", url: "https://openreview.net/pdf?id=Y089dOJOwf" },
    ],
  },
  timefuse: {
    title: "Breaking Silos: Adaptive Model Fusion Unlocks Better Time Series Forecasting",
    venue: "ICML 2025",
    topics: ["Time Series", "Forecasting", "Model Fusion"],
    insights: {
      "model-fusion": "Choosing and blending models per sample captures complementary strengths that static ensembles miss.",
      "time-series-analysis": "Different temporal samples favor different forecasters, making sample-level adaptation valuable.",
    },
    links: [
      { label: "PDF", url: "https://raw.githubusercontent.com/mlresearch/v267/main/assets/liu25cm/liu25cm.pdf" },
      { label: "GitHub", url: "https://github.com/ZhiningLiu1998/TimeFuse" },
    ],
  },
  "language-flow": {
    title: "Language in the Flow of Time: Time-Series-Paired Texts Weaved into a Unified Temporal Narrative",
    venue: "ICLR 2026",
    topics: ["Time Series", "Language Modeling", "Multimodal Learning"],
    insights: {
      "time-series-analysis": "A shared temporal narrative lets models reason jointly over numeric signals and linguistic context.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2502.08942" },
      { label: "GitHub", url: "https://github.com/iDEA-iSAIL-Lab-UIUC/TaTS" },
    ],
  },
  backtime: {
    title: "BACKTIME: Backdoor Attacks on Multivariate Time Series Forecasting",
    venue: "NeurIPS 2024",
    topics: ["Time Series", "Backdoor Attacks", "Forecasting"],
    insights: {
      "time-series-analysis": "A forecaster can retain clean accuracy yet fail under sparse temporal triggers, exposing a hidden reliability risk.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2410.02195" },
      { label: "GitHub", url: "https://github.com/xiaolin-cs/BackTime" },
    ],
  },
  planetalign: {
    title: "PlanetAlign: A Comprehensive Python Library for Benchmarking Network Alignment",
    venue: "ICLR 2026",
    topics: ["Network Alignment", "Graph Learning", "Benchmarking"],
    insights: {
      "graph-learning": "Standardized evaluation reveals how strongly alignment performance depends on graph conditions and protocol choices.",
    },
    links: [
      { label: "PDF", url: "https://arxiv.org/pdf/2505.21366" },
      { label: "GitHub", url: "https://github.com/yq-leo/PlanetAlign" },
      { label: "Docs", url: "https://planetalign.readthedocs.io/en/latest/" },
    ],
  },
};
