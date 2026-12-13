/** "(development) $" */
export function Prompt({ prompt }) {
  return (
    <span className="whitespace-nowrap text-[#4ade80]">
      <b className={`font-semibold ${prompt.isDetached ? 'text-danger' : 'text-accent'}`}>
        ({prompt.label})
      </b>{' '}
      $
    </span>
  );
}
