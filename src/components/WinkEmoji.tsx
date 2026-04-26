const WinkEmoji = () => {
  return (
    <svg
      width="60"
      height="60"
      viewBox="0 0 100 100"
      style={{ verticalAlign: "middle" }}
    >
      <g
        style={{
          transformOrigin: "50px 50px",
          animation: "tilt 4s ease-in-out infinite",
        }}
      >
        {/* Left Eye */}
        <circle cx="35" cy="40" r="6" fill="#fff" />

        {/* Right Eye (wink controlled by scale) */}
        <g className="winkEye">
          <circle cx="65" cy="40" r="6" fill="#fff" />
        </g>

        {/* Smile */}
        <path
          d="M30 60 Q50 80 70 60"
          stroke="#fff"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </g>

      <style>{`
        @keyframes tilt {
          0%, 45% { transform: rotate(0deg); }
          55%     { transform: rotate(12deg); }
          65%,100%{ transform: rotate(0deg); }
        }

        .winkEye {
          transform-origin: 65px 40px;
          animation: wink 4s ease-in-out infinite;
        }

        @keyframes wink {
          0%, 45% { transform: scaleY(1); }
          55%     { transform: scaleY(0.1); } /* الغمزة */
          65%,100%{ transform: scaleY(1); }
        }
      `}</style>
    </svg>
  );
};

export default WinkEmoji;