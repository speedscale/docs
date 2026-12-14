import React from 'react';
import Card from '@site/src/components/Card';
import CardHeader from '@site/src/components/Card/CardHeader';
import CardBody from '@site/src/components/Card/CardBody';
import CardFooter from '@site/src/components/Card/CardFooter';

const AICodeGenerationCard = () => {
  return (
    <Card shadow="md">
      <CardHeader 
        style={{ backgroundColor: '#f8f9fa', borderBottom: '1px solid #e0e0e0' }}
        textAlign="center"
        weight="Bold"
      >
        <h3 style={{ margin: 0, marginBottom: '1rem' }}>🤖 AI Code Generation & Development</h3>
      </CardHeader>
      <CardBody className="padding-vert--md">
        Leading AI-powered development tools that integrate with MCP for enhanced coding productivity.
      </CardBody>
      <CardFooter style={{ backgroundColor: '#f8f9fa', textAlign: 'center', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center' }}>
        <a href="https://claude.com/claude-code" className="button button--secondary">Claude Code</a>
        <a href="https://openai.com/codex" className="button button--secondary">OpenAI Codex</a>
        <a href="https://github.com/features/copilot" className="button button--secondary">GitHub Copilot</a>
        <a href="https://antigravity.google" className="button button--secondary">Google Antigravity</a>
        <a href="https://kiro.dev" className="button button--secondary">Amazon Kiro</a>
        <a href="https://cursor.com" className="button button--secondary">Cursor</a>
      </CardFooter>
    </Card>
  );
};

export default AICodeGenerationCard;
