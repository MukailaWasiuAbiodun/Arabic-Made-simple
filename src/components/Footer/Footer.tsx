import "./footer.css";
import faceBookIcon from "../../assets/icons/faceBookIcon.png";
import XIcon from "../../assets/icons/XIcon.png";
import InstagramIcon from "../../assets/icons/InstagramIcon.jpg";
import YouTubeIcon from "../../assets/icons/YouTubeIcon.jpg";

const Footer = () => {
  return (
    <div className="footer">
      <div className="footer-icons">
        <img src={faceBookIcon} alt="" />
        <img src={XIcon} alt="" />
        <img src={InstagramIcon} alt="" />
        <img src={YouTubeIcon} alt="" />
      </div>

      <ul>
        <li>Video Description</li>
        <li>Help Center</li>
        <li>Gift Cards</li>
        <li>Media Center</li>

        <li>Investor Relations</li>
        <li>Jobs</li>
        <li>Terms of Use</li>
        <li>Privacy</li>
        <li>Legal Notices</li>
        <li>cookie Preferences</li>
        <li>Corporate Information</li>
        <li>Contact Us</li>
        <li>Speed Test</li>
        <li>Only on Arabic Made Simple</li>
      </ul>

      <p className="copyright-text">
        {" "}
        @2025 Arabic Made Simple <br /> <br /> Powered by Pynas Technologies LTD
      </p>
    </div>
  );
};

export default Footer;
