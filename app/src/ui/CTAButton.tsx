import './cta-button.css'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
}

const CTAButton: React.FC<Props> = ({ label, ...rest }) => {
  return (
    <button className="cta-button" type="button" {...rest}>
      {label}
    </button>
  )
}

export default CTAButton
