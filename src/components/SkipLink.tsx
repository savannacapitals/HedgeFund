/** First focusable element on every page: lets keyboard and screen-reader visitors jump past the header. */
export default function SkipLink() {
    return (
        <a href="#main-content" className="skip-link">
            Skip to main content
        </a>
    );
}
