import React, { useState, useEffect } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, GripVertical, Play, Pause, Trash2, Plus, ArrowLeft, CheckCircle, SkipForward, Layers, Ungroup, Copy } from "lucide-react";

// Predefined palette blocks
const PRESET_BLOCKS = [
  { id: "preset-5", name: "5 分钟", duration: 5 * 60 },
  { id: "preset-10", name: "10 分钟", duration: 10 * 60 },
  { id: "preset-15", name: "15 分钟", duration: 15 * 60 },
  { id: "preset-30", name: "30 分钟", duration: 30 * 60 },
  { id: "preset-60", name: "60 分钟", duration: 60 * 60 },
];

function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

// Format seconds into MM:SS
const format = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const beep = (times) => {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  for (let i = 0; i < times; i++) {
    const osc = ctx.createOscillator();
    osc.frequency.value = 800;
    osc.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.3);
    osc.stop(ctx.currentTime + i * 0.3 + 0.2);
  }
};

function SortableItem({ id, block, onRemove, onNameChange, isSelected, onToggleSelect, onUngroup, onDuplicate }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (block.isGroup) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`group-block ${isDragging ? "is-dragging" : ""}`}
      >
        <div className="group-header">
          <div className="block-left">
            <div className="drag-handle" {...attributes} {...listeners}>
              <GripVertical size={20} />
            </div>
            <input
              className="task-input"
              value={block.name}
              onChange={(e) => onNameChange(id, e.target.value)}
              placeholder="模块名称..."
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            />
            <code style={{ marginLeft: 8 }}>{format(block.duration)}</code>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="icon-button" onClick={() => onUngroup(id)} title="拆分组合" style={{ padding: '4px 8px' }}>
              <Layers size={16} /> 拆分
            </button>
            <button className="icon-button" onClick={() => onDuplicate(id)} title="复制组合" style={{ padding: '4px 8px' }}>
              <Copy size={16} />
            </button>
            <button className="delete-btn" onClick={() => onRemove(id)} title="移除">
              <Trash2 size={18} />
            </button>
          </div>
        </div>
        <div className="group-sub-blocks">
          {block.tasks.map((task, idx) => (
            <div key={task.id} className="sub-block-item">
              <span>{idx + 1}. {task.name}</span>
              <code>{format(task.duration)}</code>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`time-block ${isDragging ? "is-dragging" : ""}`}
    >
      <div className="block-left">
        <div className="drag-handle" {...attributes} {...listeners}>
          <GripVertical size={20} />
        </div>
        <div className="checkbox-wrapper" onClick={(e) => e.stopPropagation()}>
          <input 
            type="checkbox" 
            className="checkbox-input"
            checked={!!isSelected}
            onChange={() => onToggleSelect(id)}
          />
        </div>
        <input
          className="task-input"
          value={block.name}
          onChange={(e) => onNameChange(id, e.target.value)}
          placeholder="任务名称..."
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        />
        <code style={{ marginLeft: 8 }}>{format(block.duration)}</code>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          className="delete-btn"
          onClick={() => onDuplicate(id)}
          title="复制块"
          style={{ color: 'var(--text-h)' }}
        >
          <Copy size={18} />
        </button>
        <button
          className="delete-btn"
          onClick={() => onRemove(id)}
          title="移除"
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState("builder"); // 'builder' or 'running'
  
  // Builder State
  const [timelines, setTimelines] = useState([
    { id: 'default', name: "时间轴 1", blocks: [] }
  ]);
  const [activeTimelineId, setActiveTimelineId] = useState('default');
  const [selectedBlocks, setSelectedBlocks] = useState([]);

  const timelineBlocks = timelines.find(t => t.id === activeTimelineId)?.blocks || [];

  const setTimelineBlocks = (action) => {
    setTimelines(prev => prev.map(tl => {
      if (tl.id === activeTimelineId) {
        const newBlocks = typeof action === 'function' ? action(tl.blocks) : action;
        return { ...tl, blocks: newBlocks };
      }
      return tl;
    }));
  };
  
  // Running State
  const [globalTime, setGlobalTime] = useState(0);
  const [running, setRunning] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // === DND Kit Handlers ===
  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setTimelineBlocks((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const addBlockToTimeline = (preset) => {
    setTimelineBlocks((prev) => [
      ...prev,
      {
        id: generateId(), // unique instance id
        name: `任务 ${prev.length + 1} (${preset.name})`,
        duration: preset.duration,
      },
    ]);
  };

  const updateBlockName = (id, newName) => {
    setTimelineBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, name: newName } : b))
    );
  };

  const removeBlock = (id) => {
    setTimelineBlocks((prev) => prev.filter((b) => b.id !== id));
    setSelectedBlocks((prev) => prev.filter(b => b !== id));
  };

  const duplicateBlock = (id) => {
    setTimelineBlocks((prev) => {
      const idx = prev.findIndex(b => b.id === id);
      if (idx === -1) return prev;
      const blockToCop = prev[idx];
      const newBlock = { 
        ...blockToCop, 
        id: generateId(), 
        name: `${blockToCop.name} (副本)`,
        tasks: blockToCop.tasks ? blockToCop.tasks.map(t => ({...t, id: generateId()})) : undefined 
      };
      const newArray = [...prev];
      newArray.splice(idx + 1, 0, newBlock);
      return newArray;
    });
  };

  const toggleSelectBlock = (id) => {
    setSelectedBlocks(prev => 
      prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]
    );
  };

  const groupSelectedBlocks = () => {
    if (selectedBlocks.length < 2) return;
    
    setTimelineBlocks(prev => {
      const blocksToGroup = prev.filter(b => selectedBlocks.includes(b.id));
      const firstIndex = prev.findIndex(b => selectedBlocks.includes(b.id));
      
      const newGroup = {
        id: generateId(),
        isGroup: true,
        name: `组合模块 (${blocksToGroup.length}项)`,
        duration: blocksToGroup.reduce((acc, curr) => acc + curr.duration, 0),
        tasks: blocksToGroup.map(b => ({...b}))
      };
      
      const newBlocks = prev.filter(b => !selectedBlocks.includes(b.id));
      newBlocks.splice(firstIndex !== -1 ? firstIndex : newBlocks.length, 0, newGroup);
      return newBlocks;
    });
    
    setSelectedBlocks([]);
  };

  const ungroupBlock = (groupId) => {
    setTimelineBlocks(prev => {
      const groupIndex = prev.findIndex(b => b.id === groupId);
      if (groupIndex === -1) return prev;
      
      const group = prev[groupIndex];
      const newBlocks = [...prev];
      newBlocks.splice(groupIndex, 1, ...group.tasks);
      return newBlocks;
    });
  };

  // === Exam Runner ===
  const [examStages, setExamStages] = useState([]);
  const [activeStageIndex, setActiveStageIndex] = useState(0);

  const startExam = () => {
    const activeTLs = timelines.filter(tl => tl.blocks.length > 0);
    if (activeTLs.length === 0) return;
    
    const total = activeTLs.reduce((acc, tl) => 
      acc + tl.blocks.reduce((bAcc, b) => bAcc + b.duration, 0), 0
    );
    setGlobalTime(total);

    const stages = activeTLs.map(tl => {
      return {
        id: tl.id,
        name: tl.name,
        timers: tl.blocks.map((b, i) => {
          if (b.isGroup) {
            return {
              ...b,
              running: false,
              activeTaskIndex: 0,
              tasks: b.tasks.map((t, ti) => ({
                ...t,
                name: t.name || `子任务 ${ti + 1}`,
                time: t.duration,
                actualTime: 0,
                completed: false
              }))
            };
          }
          return {
            ...b,
            name: b.name || `第 ${i + 1} 块`,
            time: b.duration,
            running: false,
            actualTime: 0,
            completed: false
          };
        })
      };
    });

    setExamStages(stages);
    setActiveStageIndex(0);
    setRunning(true);
    setMode("running");
    setSelectedBlocks([]);
  };

  const timers = examStages[activeStageIndex]?.timers || [];

  const setTimers = (action) => {
    setExamStages(prev => prev.map((stage, idx) => {
      if (idx === activeStageIndex) {
        const newTimers = typeof action === 'function' ? action(stage.timers) : action;
        return { ...stage, timers: newTimers };
      }
      return stage;
    }));
  };

  const backToBuilder = () => {
    setMode("builder");
    setRunning(false);
  };

  // 全局计时器
  useEffect(() => {
    if (!running || mode !== "running") return;

    const interval = setInterval(() => {
      setGlobalTime((t) => {
        if (t <= 0) {
          beep(3);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [running, mode]);

  // 单题/模块计时
  useEffect(() => {
    if (mode !== "running") return;

    const interval = setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running) return t;

          if (t.isGroup) {
            const currentIdx = t.activeTaskIndex;
            if (currentIdx >= t.tasks.length) {
              return { ...t, running: false };
            }
            
            let activeTask = t.tasks[currentIdx];
            if (activeTask.time > 0) {
              const updatedTasks = [...t.tasks];
              updatedTasks[currentIdx] = { 
                ...activeTask, 
                time: activeTask.time - 1,
                actualTime: (activeTask.actualTime || 0) + 1
              };
              return { ...t, tasks: updatedTasks };
            } else if (activeTask.time === 0 && !activeTask.completed) {
              beep(1);
              const updatedTasks = [...t.tasks];
              updatedTasks[currentIdx] = { ...activeTask, completed: true };
              
              if (currentIdx + 1 < t.tasks.length) {
                return { ...t, tasks: updatedTasks, activeTaskIndex: currentIdx + 1 };
              } else {
                return { ...t, tasks: updatedTasks, running: false };
              }
            }
            return t;

          } else {
            if (t.time > 0) {
              return { ...t, time: t.time - 1, actualTime: (t.actualTime || 0) + 1 };
            }
            if (t.time === 0 && !t.completed) {
              beep(1);
              return { ...t, running: false, completed: true };
            }
            return t;
          }
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [mode, activeStageIndex]);

  // Stage Advance Check
  useEffect(() => {
    if (mode !== "running") return;
    
    if (examStages[activeStageIndex]) {
       const currentStage = examStages[activeStageIndex];
       const stageFinished = currentStage.timers.length > 0 && currentStage.timers.every(t => {
          if (t.isGroup) {
             return t.activeTaskIndex >= t.tasks.length || t.tasks.every(st => st.time === 0 || st.completed);
          }
          return t.time === 0 || t.completed;
       });
       
       if (stageFinished && activeStageIndex + 1 < examStages.length) {
          beep(2); // Two beeps for next stage
          setActiveStageIndex(idx => idx + 1);
       }
    }
  }, [mode, examStages, activeStageIndex]);

  const startTimer = (index) => {
    setTimers((prev) =>
      prev.map((t, i) => (i === index ? { ...t, running: true } : t))
    );
  };

  const pauseTimer = (index) => {
    setTimers((prev) =>
      prev.map((t, i) => (i === index ? { ...t, running: false } : t))
    );
  };

  const endExam = () => {
    setRunning(false);
    setMode("stats");
  };

  const finishTimerEarly = (index, subIndex = null) => {
    setTimers((prev) =>
      prev.map((t, i) => {
        if (i !== index) return t;
        
        if (t.isGroup) {
          if (subIndex !== null) {
            const updatedTasks = [...t.tasks];
            updatedTasks[subIndex] = { ...updatedTasks[subIndex], time: 0, completed: true };
            const isCurrent = t.activeTaskIndex === subIndex;
            let nextIndex = t.activeTaskIndex;
            if (isCurrent && subIndex + 1 < t.tasks.length) {
              nextIndex = subIndex + 1;
            } else if (isCurrent && subIndex + 1 >= t.tasks.length) {
               return { ...t, tasks: updatedTasks, running: false, activeTaskIndex: nextIndex };
            }
            return { ...t, tasks: updatedTasks, activeTaskIndex: nextIndex };
          }
          return t;
        } else {
           return { ...t, time: 0, running: false, completed: true };
        }
      })
    );
  };

  // === Renders ===
  if (mode === "builder") {
    const totalDuration = timelineBlocks.reduce((acc, curr) => acc + curr.duration, 0);

    return (
      <div style={{ padding: "40px 20px" }}>
        <h1>📚 考试计时系统</h1>
        
        <div className="builder-layout">
          <div className="palette-section">
            <h3><Clock size={20} /> 添加时间块</h3>
            <p style={{ fontSize: 14, marginBottom: 16 }}>点击下方预设的时间块将其加入考试时间轴</p>
            <div className="palette-blocks">
              {PRESET_BLOCKS.map((preset) => (
                <div 
                  key={preset.id} 
                  className="time-block palette-item"
                  onClick={() => addBlockToTimeline(preset)}
                >
                  <Plus size={16} style={{ marginRight: 4 }} />
                  {preset.name}
                </div>
              ))}
            </div>
          </div>

          <div className="timeline-section">
            <div className="timeline-tabs">
              {timelines.map(tl => (
                <div 
                  key={tl.id} 
                  className={`tab-item ${activeTimelineId === tl.id ? 'active' : ''}`}
                  onClick={() => setActiveTimelineId(tl.id)}
                >
                  {activeTimelineId === tl.id ? (
                    <input 
                      className="tab-rename-input"
                      value={tl.name}
                      onChange={(e) => {
                        setTimelines(prev => prev.map(t => t.id === tl.id ? { ...t, name: e.target.value } : t))
                      }}
                      onClick={e => e.stopPropagation()}
                    />
                  ) : (
                    tl.name
                  )}
                  {timelines.length > 1 && (
                    <div 
                      onClick={(e) => {
                        e.stopPropagation();
                        setTimelines(prev => prev.filter(t => t.id !== tl.id));
                        if (activeTimelineId === tl.id) setActiveTimelineId(timelines[0].id);
                      }}
                      style={{marginLeft: 4, width: 16, height: 16, display: 'flex', alignItems:'center', justifyContent:'center', borderRadius:'50%', background:'rgba(0,0,0,0.1)'}}
                    >
                      ×
                    </div>
                  )}
                </div>
              ))}
              <div 
                className="tab-item" 
                onClick={() => {
                   const newId = generateId();
                   setTimelines(prev => [...prev, { id: newId, name: `时间轴 ${prev.length + 1}`, blocks: [] }]);
                   setActiveTimelineId(newId);
                }}
              >
                <Plus size={14} /> 新增时间轴
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}><GripVertical size={20} /> 组建区</h3>
              {selectedBlocks.length > 1 && (
                <button className="primary-btn" style={{ padding: '6px 12px', fontSize: 14, width: 'auto' }} onClick={groupSelectedBlocks}>
                  <Layers size={16} /> 组合首选 ({selectedBlocks.length})
                </button>
              )}
            </div>
            <p style={{ fontSize: 14, marginBottom: 16 }}>按住左侧把手拖拽可调整顺序。总时长: <strong>{format(totalDuration)}</strong></p>
            
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <div className="timeline-blocks">
                <SortableContext
                  items={timelineBlocks.map((b) => b.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {timelineBlocks.length === 0 && (
                    <div style={{ textAlign: "center", color: "var(--text)", padding: 40 }}>
                      时间轴为空，请从上方添加时间块。
                    </div>
                  )}
                  {timelineBlocks.map((block) => (
                    <SortableItem 
                      key={block.id} 
                      id={block.id} 
                      block={block} 
                      onRemove={removeBlock}
                      onNameChange={updateBlockName} 
                      isSelected={selectedBlocks.includes(block.id)}
                      onToggleSelect={toggleSelectBlock}
                      onUngroup={ungroupBlock}
                      onDuplicate={duplicateBlock}
                    />
                  ))}
                </SortableContext>
              </div>
            </DndContext>
          </div>

          <button 
            className="primary-btn" 
            onClick={startExam}
            disabled={timelineBlocks.length === 0}
          >
            <Play size={20} /> 组装完成并开始
          </button>
        </div>
      </div>
    );
  } // End builder mode

  if (mode === "stats") {
    return (
      <div style={{ padding: "40px 20px", maxWidth: 800, margin: "0 auto" }}>
        <h1>📊 考试数据统计</h1>
        <table className="stats-table">
          <thead>
            <tr>
              <th>任务名称</th>
              <th>计划用时</th>
              <th>实际用时</th>
              <th>完成状态</th>
            </tr>
          </thead>
          <tbody>
            {examStages.map((stage, stageIdx) => (
              <React.Fragment key={stage.id}>
                {examStages.length > 1 && (
                  <tr>
                    <td colSpan={4} style={{ background: 'var(--accent-bg)', color: 'var(--accent)', fontWeight: 'bold', textAlign: 'center' }}>
                      === {stage.name} ===
                    </td>
                  </tr>
                )}
                {stage.timers.map((t, i) => {
                  if (t.isGroup) {
                    return (
                      <React.Fragment key={`${stageIdx}-${i}`}>
                        <tr style={{ background: 'var(--social-bg)' }}>
                          <td colSpan={4}><strong>{t.name}</strong> (含 {t.tasks.length} 项)</td>
                        </tr>
                        {t.tasks.map((st, si) => {
                           const completed = st.time === 0 || st.completed;
                           return (
                             <tr key={`${stageIdx}-${i}-${si}`}>
                               <td style={{ paddingLeft: 30 }}>└ {st.name}</td>
                               <td><code style={{background: 'transparent', padding: 0}}>{format(st.duration)}</code></td>
                               <td><code style={{background: 'transparent', padding: 0}}>{format(st.actualTime || 0)}</code></td>
                               <td>
                                 {completed ? (
                                   <span style={{ color: "var(--accent)", fontWeight: "bold" }}>已完成</span>
                                 ) : (
                                   <span style={{ color: "var(--text)" }}>未完成 (剩 {format(st.time)})</span>
                                 )}
                               </td>
                             </tr>
                           )
                        })}
                      </React.Fragment>
                    );
                  }

                  const completed = t.time === 0 || t.completed;
                  return (
                    <tr key={`${stageIdx}-${i}`}>
                      <td>{t.name}</td>
                      <td><code style={{background: 'transparent', padding: 0}}>{format(t.duration)}</code></td>
                      <td><code style={{background: 'transparent', padding: 0}}>{format(t.actualTime || 0)}</code></td>
                      <td>
                        {completed ? (
                          <span style={{ color: "var(--accent)", fontWeight: "bold" }}>已完成</span>
                        ) : (
                          <span style={{ color: "var(--text)" }}>未完成 (剩 {format(t.time)})</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
        
        <div style={{ marginTop: 32, display: 'flex', gap: 16, justifyContent: 'center' }}>
          <button className="primary-btn" style={{ maxWidth: 300 }} onClick={backToBuilder}>
            <ArrowLeft size={20} /> 返回编辑并重新开始
          </button>
        </div>
      </div>
    );
  }

  // mode === 'running'
  return (
    <div style={{ padding: "40px 20px", maxWidth: 600, margin: "0 auto" }}>
      <div className="exam-header">
        <button className="icon-button" onClick={backToBuilder}>
          <ArrowLeft size={16} /> 返回编辑
        </button>
        <h2 style={{ margin: 0, flex: 1, textAlign: "center" }}>总剩余：{format(globalTime)}</h2>
        <button className="icon-button" onClick={() => setRunning(!running)}>
          {running ? <Pause size={16} /> : <Play size={16} />} 
          <span style={{ marginLeft: 4 }}>{running ? "暂停全局" : "继续全局"}</span>
        </button>
      </div>
      
      {examStages.length > 1 && (
        <div className="stage-title">
          当前进度: [{activeStageIndex + 1} / {examStages.length}] {examStages[activeStageIndex]?.name}
        </div>
      )}

      <div style={{ marginTop: 24 }}>
        {timers.map((t, i) => {
          if (t.isGroup) {
            const groupFinished = t.activeTaskIndex >= t.tasks.length || t.tasks.every(st => st.time === 0 || st.completed);
            return (
              <div key={i} className="group-card">
                <div className="group-card-header">
                  <h3>{t.name}</h3>
                  <div className="timer-controls">
                    {!groupFinished ? (
                      t.running ? (
                        <button className="icon-button" style={{ background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent-border)' }} onClick={() => pauseTimer(i)}>
                          <Pause size={16} /> 全部暂停
                        </button>
                      ) : (
                        <button className="icon-button" style={{ background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent-border)' }} onClick={() => startTimer(i)}>
                          <Play size={16} /> {t.activeTaskIndex === 0 ? "开始模块" : "继续模块"}
                        </button>
                      )
                    ) : (
                      <div style={{ color: "var(--accent)", fontWeight: "bold" }}>模块已结束</div>
                    )}
                  </div>
                </div>
                <div className="group-card-inner">
                  {t.tasks.map((st, si) => {
                    const isActive = t.activeTaskIndex === si && t.running;
                    const isCompleted = st.time === 0 || st.completed;
                    return (
                      <div key={si} className="timer-card is-subtask" style={isActive ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 1px var(--accent)' } : {}}>
                        <div>
                          <h4 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--text-h)' }}>{si + 1}. {st.name}</h4>
                          <div className="time" style={{ fontSize: 20 }}>{format(st.time)}</div>
                        </div>
                        <div className="timer-controls">
                          {!isCompleted ? (
                            <button className="icon-button" onClick={() => finishTimerEarly(i, si)} title="提前完成此任务">
                              <SkipForward size={14} /> 跳过
                            </button>
                          ) : (
                            <div style={{ color: "var(--text)", fontSize: 14 }}>已结束 (用时: {format(st.actualTime)})</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          // Normal task
          return (
            <div key={i} className="timer-card">
              <div>
                <h3>{t.name}</h3>
                <div className="time">{format(t.time)}</div>
              </div>

              <div className="timer-controls">
                {t.time > 0 && !t.completed ? (
                  <>
                    {t.running ? (
                      <button className="icon-button" onClick={() => pauseTimer(i)}>
                        <Pause size={16} /> 暂停
                      </button>
                    ) : (
                      <button className="icon-button" onClick={() => startTimer(i)}>
                        <Play size={16} /> 开始
                      </button>
                    )}
                    <button className="icon-button" onClick={() => finishTimerEarly(i)} title="提前完成此任务">
                      <SkipForward size={16} /> 跳过
                    </button>
                  </>
                ) : (
                  <div style={{ color: "var(--text-h)", fontWeight: "bold" }}>已结束</div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div style={{ marginTop: 40, display: "flex", justifyContent: "center" }}>
        <button className="icon-button" style={{ padding: "12px 24px", fontSize: 16 }} onClick={endExam}>
          <CheckCircle size={20} /> 结束考试并查看统计
        </button>
      </div>
    </div>
  );
}