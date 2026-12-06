const Map = () => {
  return (
    <div>
      <iframe
        src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3964.315432053942!2d3.368652974947342!3d6.481676623648075!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x103b8dcc214e4183%3A0x5f23f73a4db21eaa!2sPynas%20Technologies%20LTD!5e0!3m2!1sen!2sng!4v1791356831477!5m2!1sen!2sng"
        width="600"
        height="450"
        style={{ border: 0 }}
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        title="Pynas Technologies LTD location"
      />
    </div>
  );
};

export default Map;