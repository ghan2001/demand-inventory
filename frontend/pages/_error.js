function Error({ statusCode }) {
    return (
        <div style={{ padding: '2rem', textAlign: 'center' }}>
            <h1>{statusCode ? `An error ${statusCode} occurred on server` : 'An error occurred on client'}</h1>
            <p>Please try refreshing the page or contacting support if the problem persists.</p>
        </div>
    );
}

Error.getInitialProps = ({ res, err }) => {
    const statusCode = res ? res.statusCode : err ? err.statusCode : 404;
    return { statusCode };
};

export default Error;
