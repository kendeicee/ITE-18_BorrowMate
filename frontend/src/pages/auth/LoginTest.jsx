// Simple test component to verify rendering works
export default function LoginTest() {
  return (
    <div style={{ padding: '20px', backgroundColor: '#f0f0f0' }}>
      <h1 style={{ color: 'red', fontSize: '24px' }}>TEST: Can you see this?</h1>
      <button 
        style={{
          backgroundColor: '#1AAA55',
          color: 'white',
          padding: '10px 20px',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer',
          fontSize: '16px'
        }}
        onClick={() => alert('Button works!')}
      >
        Click Me - Test Button
      </button>
      <p>If you can see this and the button works, React is rendering correctly.</p>
    </div>
  )
}

