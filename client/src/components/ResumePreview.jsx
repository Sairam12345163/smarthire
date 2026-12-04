import React from 'react';
import './ResumePreview.css';

const ResumePreview = ({ resumeData }) => {
    const { personalInfo = {}, experience = [], education = [], skills = [], summary = '' } = resumeData;

    return (
        <div className="resume-preview-container print-area">
            {/* Header */}
            <header className="resume-header">
                <h1 className="candidate-name">{personalInfo.name || 'Your Name'}</h1>
                <div className="contact-info">
                    {personalInfo.phone && <span>📞 {personalInfo.phone}</span>}
                    {personalInfo.email && <span>✉️ {personalInfo.email}</span>}
                    {personalInfo.location && <span>📍 {personalInfo.location}</span>}
                    {personalInfo.linkedin && (
                        <span>
                            🔗{' '}
                            <a href={personalInfo.linkedin} target="_blank" rel="noopener noreferrer">
                                LinkedIn
                            </a>
                        </span>
                    )}
                </div>
            </header>

            {/* Summary */}
            {summary && (
                <section className="resume-section">
                    <h2 className="section-title">Professional Summary</h2>
                    <p className="summary-text">{summary}</p>
                </section>
            )}

            {/* Experience */}
            {experience.length > 0 && (
                <section className="resume-section">
                    <h2 className="section-title">Work Experience</h2>
                    <div className="experience-list">
                        {experience.map((exp, index) => (
                            <div key={index} className="experience-item">
                                <div className="experience-header">
                                    <h3 className="company-name">{exp.company || 'Company'}</h3>
                                    <span className="duration-text">{exp.duration || 'Duration'}</span>
                                </div>
                                <h4 className="role-title">{exp.role || 'Role'}</h4>
                                <p className="description-text">
                                    {exp.enhancedDescription || exp.description || 'Description'}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Education */}
            {education.length > 0 && (
                <section className="resume-section">
                    <h2 className="section-title">Education</h2>
                    <div className="education-list">
                        {education.map((edu, index) => (
                            <div key={index} className="education-item">
                                <div className="education-header">
                                    <h3 className="institution-name">{edu.institution || 'Institution'}</h3>
                                    <span className="year-text">{edu.year || 'Year'}</span>
                                </div>
                                <h4 className="degree-title">{edu.degree || 'Degree'}</h4>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Skills */}
            {skills.length > 0 && (
                <section className="resume-section">
                    <h2 className="section-title">Skills</h2>
                    <div className="skills-chips-preview">
                        {skills.map((skill, index) => (
                            <span key={index} className="preview-skill-chip">
                                {skill}
                            </span>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};

export default ResumePreview;
