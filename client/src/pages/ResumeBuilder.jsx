import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import ResumePreview from '../components/ResumePreview';
import './ResumeBuilder.css';

const ResumeBuilder = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    
    // Resume Form State
    const [personalInfo, setPersonalInfo] = useState({
        name: '',
        email: '',
        phone: '',
        linkedin: '',
        location: ''
    });
    const [experience, setExperience] = useState([
        { company: '', role: '', duration: '', description: '', enhancedDescription: '' }
    ]);
    const [education, setEducation] = useState([
        { institution: '', degree: '', year: '' }
    ]);
    const [skills, setSkills] = useState([]);
    const [skillInput, setSkillInput] = useState('');
    const [summary, setSummary] = useState('');
    const [suggestedSkills, setSuggestedSkills] = useState([]);

    // Page state
    const [loading, setLoading] = useState(true);
    const [aiGenerating, setAiGenerating] = useState(false);
    const [saveStatus, setSaveStatus] = useState({ success: false, error: null, saving: false });
    const [aiResult, setAiResult] = useState(null); // Store AI enhanced data from generation

    // Fetch existing resume
    useEffect(() => {
        const fetchResume = async () => {
            try {
                const res = await api.get('/api/resume/mine');
                if (res.data) {
                    const data = res.data;
                    setPersonalInfo(data.personalInfo || { name: '', email: '', phone: '', linkedin: '', location: '' });
                    setExperience(data.experience?.length ? data.experience : [{ company: '', role: '', duration: '', description: '', enhancedDescription: '' }]);
                    setEducation(data.education?.length ? data.education : [{ institution: '', degree: '', year: '' }]);
                    setSkills(data.skills || []);
                    setSummary(data.summary || '');
                    setSuggestedSkills(data.suggestedSkills || []);
                    if (data.summary) {
                        setAiResult({
                            summary: data.summary,
                            enhancedExperiences: (data.experience || []).map(exp => ({
                                original: exp.description || '',
                                enhanced: exp.enhancedDescription || ''
                            })),
                            suggestedSkills: data.suggestedSkills || []
                        });
                    }
                }
            } catch (err) {
                console.log('No existing resume found or fetch failed, starting fresh');
            } finally {
                setLoading(false);
            }
        };
        fetchResume();
    }, []);

    // Change handlers
    const handlePersonalInfoChange = (e) => {
        const { name, value } = e.target;
        setPersonalInfo(prev => ({ ...prev, [name]: value }));
    };

    // Experience helpers
    const handleExperienceChange = (index, field, value) => {
        setExperience(prev => prev.map((exp, idx) => {
            if (idx === index) {
                return { ...exp, [field]: value };
            }
            return exp;
        }));
    };

    const addExperience = () => {
        setExperience(prev => [...prev, { company: '', role: '', duration: '', description: '', enhancedDescription: '' }]);
    };

    const removeExperience = (index) => {
        if (experience.length > 1) {
            setExperience(prev => prev.filter((_, idx) => idx !== index));
        }
    };

    // Education helpers
    const handleEducationChange = (index, field, value) => {
        setEducation(prev => prev.map((edu, idx) => {
            if (idx === index) {
                return { ...edu, [field]: value };
            }
            return edu;
        }));
    };

    const addEducation = () => {
        setEducation(prev => [...prev, { institution: '', degree: '', year: '' }]);
    };

    const removeEducation = (index) => {
        if (education.length > 1) {
            setEducation(prev => prev.filter((_, idx) => idx !== index));
        }
    };

    // Skills input
    const handleAddSkill = (e) => {
        if (e.key === 'Enter' && skillInput.trim()) {
            e.preventDefault();
            if (!skills.includes(skillInput.trim())) {
                setSkills(prev => [...prev, skillInput.trim()]);
            }
            setSkillInput('');
        }
    };

    const handleRemoveSkill = (skillToRemove) => {
        setSkills(prev => prev.filter(s => s !== skillToRemove));
    };

    // Generate Resume with Claude AI
    const handleGenerateAI = async () => {
        setAiGenerating(true);
        setSaveStatus({ success: false, error: null, saving: false });
        try {
            const response = await api.post('/api/resume/generate', {
                personalInfo,
                experience,
                education,
                skills
            });

            if (response.data) {
                const data = response.data;
                setAiResult(data);
                setSummary(data.summary);
                setSuggestedSkills(data.suggestedSkills || []);

                // Update experience list with enhanced descriptions
                const updatedExperience = experience.map((exp) => {
                    const enhanced = (data.enhancedExperiences || []).find(
                        ee => ee.original === exp.description
                    );
                    return {
                        ...exp,
                        enhancedDescription: enhanced ? enhanced.enhanced : (data.enhancedExperiences && data.enhancedExperiences[0]?.enhanced) || ''
                    };
                });
                setExperience(updatedExperience);
            }
        } catch (err) {
            console.error('AI Generation error:', err);
            setSaveStatus(prev => ({ ...prev, error: 'AI generation failed. Please try again.' }));
        } finally {
            setAiGenerating(false);
        }
    };

    // Save Resume to DB
    const handleSaveResume = async () => {
        setSaveStatus({ success: false, error: null, saving: true });
        try {
            const response = await api.post('/api/resume/save', {
                personalInfo,
                experience,
                education,
                skills,
                summary,
                suggestedSkills
            });
            if (response.data) {
                setSaveStatus({ success: true, error: null, saving: false });
            }
        } catch (err) {
            console.error('Save Resume error:', err);
            setSaveStatus({ success: false, error: 'Failed to save resume.', saving: false });
        }
    };

    // Download PDF
    const handleDownloadPDF = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="page-container container flex flex-col items-center justify-center">
                <div className="spinner spinner-dark" style={{ width: '40px', height: '40px', marginBottom: '16px' }}></div>
                <p>Loading your resume builder session...</p>
            </div>
        );
    }

    return (
        <div className="page-container resume-builder-layout">
            <div className="resume-builder-form-panel">
                {/* Step Progress Bar */}
                <div className="wizard-progress-container">
                    <div className="wizard-progress-bar">
                        <div className="wizard-progress-fill" style={{ width: `${((step - 1) / 4) * 100}%` }}></div>
                    </div>
                    <div className="wizard-steps">
                        {[1, 2, 3, 4, 5].map((s) => (
                            <div 
                                key={s} 
                                className={`wizard-step-node ${step === s ? 'active' : ''} ${step > s ? 'completed' : ''}`}
                                onClick={() => step > s && setStep(s)}
                            >
                                <span className="step-num">{s}</span>
                                <span className="step-node-label">
                                    {s === 1 && 'Info'}
                                    {s === 2 && 'Experience'}
                                    {s === 3 && 'Education'}
                                    {s === 4 && 'Skills'}
                                    {s === 5 && 'Generate'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Form Panels */}
                <div className="wizard-card-wrapper animate-slide-up">
                    {/* STEP 1: Personal Info */}
                    {step === 1 && (
                        <div className="wizard-step-content">
                            <h2 className="step-title">Personal Information</h2>
                            <p className="step-subtitle">Start by providing your contact and location details</p>
                            
                            <div className="input-group">
                                <label>Full Name*</label>
                                <input
                                    type="text"
                                    className="input-control"
                                    name="name"
                                    value={personalInfo.name}
                                    onChange={handlePersonalInfoChange}
                                    placeholder="Jane Doe"
                                    required
                                />
                            </div>

                            <div className="input-group">
                                <label>Email Address*</label>
                                <input
                                    type="email"
                                    className="input-control"
                                    name="email"
                                    value={personalInfo.email}
                                    onChange={handlePersonalInfoChange}
                                    placeholder="jane.doe@example.com"
                                    required
                                />
                            </div>

                            <div className="input-group">
                                <label>Phone Number</label>
                                <input
                                    type="text"
                                    className="input-control"
                                    name="phone"
                                    value={personalInfo.phone}
                                    onChange={handlePersonalInfoChange}
                                    placeholder="+1 (555) 123-4567"
                                />
                            </div>

                            <div className="input-group">
                                <label>LinkedIn Profile URL</label>
                                <input
                                    type="url"
                                    className="input-control"
                                    name="linkedin"
                                    value={personalInfo.linkedin}
                                    onChange={handlePersonalInfoChange}
                                    placeholder="https://linkedin.com/in/janedoe"
                                />
                            </div>

                            <div className="input-group" style={{ marginBottom: '32px' }}>
                                <label>Location</label>
                                <input
                                    type="text"
                                    className="input-control"
                                    name="location"
                                    value={personalInfo.location}
                                    onChange={handlePersonalInfoChange}
                                    placeholder="New York, NY"
                                />
                            </div>

                            <div className="wizard-actions">
                                <div></div>
                                <button 
                                    className="btn-primary" 
                                    onClick={() => setStep(2)}
                                    disabled={!personalInfo.name || !personalInfo.email}
                                >
                                    Next: Work Experience &rarr;
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: Work Experience */}
                    {step === 2 && (
                        <div className="wizard-step-content">
                            <h2 className="step-title">Work Experience</h2>
                            <p className="step-subtitle">Detail your relevant professional history</p>

                            {experience.map((exp, idx) => (
                                <div key={idx} className="experience-form-block card mt-20">
                                    <div className="form-block-header">
                                        <h3>Experience #{idx + 1}</h3>
                                        {experience.length > 1 && (
                                            <button className="remove-block-btn" onClick={() => removeExperience(idx)}>
                                                &times; Remove
                                            </button>
                                        )}
                                    </div>
                                    
                                    <div className="input-group">
                                        <label>Company Name*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={exp.company}
                                            onChange={(e) => handleExperienceChange(idx, 'company', e.target.value)}
                                            placeholder="e.g. Google"
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label>Role / Position*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={exp.role}
                                            onChange={(e) => handleExperienceChange(idx, 'role', e.target.value)}
                                            placeholder="e.g. Senior Frontend Engineer"
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label>Duration (e.g. Jan 2021 - Present)*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={exp.duration}
                                            onChange={(e) => handleExperienceChange(idx, 'duration', e.target.value)}
                                            placeholder="e.g. June 2022 - Current"
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label>Description (Responsibilities & Achievements)*</label>
                                        <textarea
                                            className="input-control"
                                            value={exp.description}
                                            onChange={(e) => handleExperienceChange(idx, 'description', e.target.value)}
                                            placeholder="Briefly describe what you built, optimization metrics, or software packages utilized..."
                                            rows="4"
                                            required
                                        ></textarea>
                                    </div>
                                </div>
                            ))}

                            <button className="btn-secondary mt-20" onClick={addExperience}>
                                ➕ Add Another Experience
                            </button>

                            <div className="wizard-actions mt-30">
                                <button className="btn-ghost" onClick={() => setStep(1)}>&larr; Back</button>
                                <button 
                                    className="btn-primary" 
                                    onClick={() => setStep(3)}
                                    disabled={experience.some(exp => !exp.company || !exp.role || !exp.duration || !exp.description)}
                                >
                                    Next: Education &rarr;
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: Education */}
                    {step === 3 && (
                        <div className="wizard-step-content">
                            <h2 className="step-title">Education</h2>
                            <p className="step-subtitle">Share your academic history and degrees</p>

                            {education.map((edu, idx) => (
                                <div key={idx} className="education-form-block card mt-20">
                                    <div className="form-block-header">
                                        <h3>Education #{idx + 1}</h3>
                                        {education.length > 1 && (
                                            <button className="remove-block-btn" onClick={() => removeEducation(idx)}>
                                                &times; Remove
                                            </button>
                                        )}
                                    </div>

                                    <div className="input-group">
                                        <label>Institution / School Name*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={edu.institution}
                                            onChange={(e) => handleEducationChange(idx, 'institution', e.target.value)}
                                            placeholder="e.g. Stanford University"
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label>Degree / Field of Study*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={edu.degree}
                                            onChange={(e) => handleEducationChange(idx, 'degree', e.target.value)}
                                            placeholder="e.g. B.S. in Computer Science"
                                            required
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label>Graduation Year (or expected)*</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            value={edu.year}
                                            onChange={(e) => handleEducationChange(idx, 'year', e.target.value)}
                                            placeholder="e.g. 2024"
                                            required
                                        />
                                    </div>
                                </div>
                            ))}

                            <button className="btn-secondary mt-20" onClick={addEducation}>
                                ➕ Add Another Education
                            </button>

                            <div className="wizard-actions mt-30">
                                <button className="btn-ghost" onClick={() => setStep(2)}>&larr; Back</button>
                                <button 
                                    className="btn-primary" 
                                    onClick={() => setStep(4)}
                                    disabled={education.some(edu => !edu.institution || !edu.degree || !edu.year)}
                                >
                                    Next: Skills &rarr;
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: Skills */}
                    {step === 4 && (
                        <div className="wizard-step-content">
                            <h2 className="step-title">Skills</h2>
                            <p className="step-subtitle">Add technical, software, or soft skills</p>

                            <div className="input-group mt-20">
                                <label>Add Skill (Type and press Enter)*</label>
                                <input
                                    type="text"
                                    className="input-control"
                                    value={skillInput}
                                    onChange={(e) => setSkillInput(e.target.value)}
                                    onKeyDown={handleAddSkill}
                                    placeholder="e.g. React, Docker, Python..."
                                />
                            </div>

                            <div className="skills-chips-wrapper">
                                {skills.map((skill, index) => (
                                    <span 
                                        key={index} 
                                        className="skill-chip blue-chip animate-fade-in"
                                        onClick={() => handleRemoveSkill(skill)}
                                        title="Click to remove"
                                    >
                                        {skill} <span className="chip-remove-cross">&times;</span>
                                    </span>
                                ))}
                                {skills.length === 0 && (
                                    <span className="no-skills-prompt">No skills added yet. Add a few above.</span>
                                )}
                            </div>

                            <div className="wizard-actions mt-40">
                                <button className="btn-ghost" onClick={() => setStep(3)}>&larr; Back</button>
                                <button 
                                    className="btn-primary" 
                                    onClick={() => setStep(5)}
                                    disabled={skills.length === 0}
                                >
                                    Next: Review & AI Enhancement &rarr;
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 5: AI Enhancer Review */}
                    {step === 5 && (
                        <div className="wizard-step-content">
                            <h2 className="step-title">AI Resume Generation</h2>
                            <p className="step-subtitle">Review details and utilize Claude to enhance your text</p>

                            {/* AI Action */}
                            {!aiResult ? (
                                <div className="ai-generation-box">
                                    <p className="ai-intro-text">
                                        Our AI engine parses your experience descriptions, matches industry-standard keywords, optimizes flow using action verbs, and formulates a tailored summary for recruiters.
                                    </p>
                                    <button 
                                        className={`btn-primary generate-ai-btn ${aiGenerating ? 'loading' : ''}`}
                                        onClick={handleGenerateAI}
                                        disabled={aiGenerating}
                                    >
                                        {aiGenerating ? (
                                            <>
                                                <div className="spinner"></div>
                                                Generating Enhanced Resume...
                                            </>
                                        ) : (
                                            '✨ Generate My Resume with AI'
                                        )}
                                    </button>
                                </div>
                            ) : (
                                <div className="ai-enhanced-content-container animate-fade-in">
                                    {/* AI Summary in Green Box */}
                                    <div className="ai-summary-card">
                                        <h4>💡 AI Written Professional Summary</h4>
                                        <p className="ai-summary-para">{summary}</p>
                                    </div>

                                    {/* Experience Enhancements side by side */}
                                    <div className="enhanced-experience-section mt-20">
                                        <h4>🛠️ Professional Experience Comparison</h4>
                                        {experience.map((exp, idx) => (
                                            <div key={idx} className="comparison-card">
                                                <h5 className="comparison-title">{exp.company} — {exp.role}</h5>
                                                <div className="comparison-grid">
                                                    <div className="original-block">
                                                        <div className="comparison-label">Original</div>
                                                        <p>{exp.description}</p>
                                                    </div>
                                                    <div className="enhanced-block">
                                                        <div className="comparison-label enhanced">Enhanced by Claude</div>
                                                        <p>{exp.enhancedDescription || 'Enhancement processing...'}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Suggested Skills as Purple Chips */}
                                    {suggestedSkills.length > 0 && (
                                        <div className="suggested-skills-block mt-20">
                                            <h4>🔮 Claude Suggested Skills</h4>
                                            <p className="step-subtitle" style={{ marginBottom: '8px' }}>Click on a chip to add it directly to your skill list</p>
                                            <div className="suggested-skills-chips">
                                                {suggestedSkills.map((ss, idx) => (
                                                    <span 
                                                        key={idx} 
                                                        className="suggested-chip"
                                                        onClick={() => {
                                                            if (!skills.includes(ss)) {
                                                                setSkills(prev => [...prev, ss]);
                                                            }
                                                        }}
                                                    >
                                                        ➕ {ss}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Action row */}
                                    <div className="save-download-actions mt-30">
                                        <button 
                                            className={`btn-primary save-btn ${saveStatus.saving ? 'loading' : ''}`}
                                            onClick={handleSaveResume}
                                            disabled={saveStatus.saving}
                                        >
                                            {saveStatus.saving ? 'Saving...' : '💾 Save Resume'}
                                        </button>
                                        <button 
                                            className="btn-secondary"
                                            onClick={handleDownloadPDF}
                                        >
                                            🖨️ Download as PDF
                                        </button>
                                    </div>

                                    {saveStatus.success && (
                                        <div className="success-banner mt-20">
                                            ✅ Resume successfully saved to your candidate database!
                                        </div>
                                    )}
                                    {saveStatus.error && (
                                        <div className="error-message mt-20">
                                            ❌ {saveStatus.error}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="wizard-actions mt-40">
                                <button className="btn-ghost" onClick={() => setStep(4)} disabled={aiGenerating}>&larr; Back</button>
                                <div></div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Live Preview Sidebar */}
            <div className="resume-builder-preview-panel">
                <div className="preview-sticky-wrapper">
                    <div className="preview-label-tag">Live Dynamic Preview</div>
                    <ResumePreview resumeData={{ personalInfo, experience, education, skills, summary }} />
                </div>
            </div>
        </div>
    );
};

export default ResumeBuilder;
